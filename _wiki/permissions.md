---
title: Database Permissions
description: "Least privilege OpenSearch/Elasticsearch roles for Arkime: what capture, a sensor viewer and a central viewer each need, with ready to run commands for both engines."
layout: wiki
permalink: "/permissions"
copyLink: True
---

- TOC
{:toc}
{: .left-nav .d-none .d-sm-block .pt-3 .with-footer .wiki-toc }

<div class="collapse-btn d-none d-sm-block"
  onclick="toggleToc()">
  <span class="fa fa-angle-double-left">
  </span>
</div>

<div class="full-height-container with-footer pt-3 pe-2 ps-2 pb-3" markdown="1">

# Database Permissions
{: .section-header.mt-1 }

Most Arkime installs use one database account with full access, usually `elastic`, `admin`, or something created alongside them, and every capture node and viewer shares it.
That gets you running, and for a single host it is a reasonable place to start.

More advanced deployments should apply the principle of least privilege and give capture, a sensor viewer and the central viewer their own accounts with their own permissions. A capture node is the most exposed box you own, sitting on a tap parsing traffic from anyone who can reach that network. Whoever gets in gets the account sitting in its config file. For more separation again, [esProxy](/esproxy) lets remote capture and viewer nodes talk to it instead of the cluster, so they never hold a database account at all.

Narrow accounts don't stop that first break-in. They decide how far it reaches.

## The three databases
{: .subsection-header }

Arkime 7 splits its data across **three** databases. They are usually the same cluster with the same prefix, which is why this is easy to miss, but each one has its own setting and they can be pulled apart.

| Database | Arkime 7 setting | Arkime 6 setting | Indices |
|---|---|---|---|
| Sessions | [sessionsDbUrl](/settings#sessionsDbUrl), [sessionsDbPrefix](/settings#sessionsDbPrefix) | [elasticsearch](/settings#elasticsearch), [prefix](/settings#prefix) | `sessions3-*` |
| Cluster | [dbUrl](/settings#dbUrl), [dbPrefix](/settings#dbPrefix) | [elasticsearch](/settings#elasticsearch), [prefix](/settings#prefix) | `files`, `stats`, `dstats`, `fields`, `sequence`, `hunts`, `queries`, `history`, `featherprint*` |
| Users | [usersDbUrl](/settings#usersDbUrl), [usersPrefix](/settings#usersPrefix) | [usersElasticsearch](/settings#usersElasticsearch), [usersPrefix](/settings#usersPrefix) | `users`, `views`, `lookups`, `shareables`, `notifiers`, `configs` |
{: .table .table-bordered .table-striped .table-sortable }

Anything without its own url falls back to `dbUrl`, and `dbUrl` falls back to [elasticsearch](/settings#elasticsearch), so an install that sets none of them puts all three in one place and the roles on this page cover it as written.

The sessions database is the one most likely to be somewhere else, because Arkime 7 can keep sessions in [ClickHouse or Postgres](/release-v7#databases) while the other two stay on OpenSearch/Elasticsearch. That takes `sessions3-*` out of these roles entirely; the cluster and users grants are unchanged.

Arkime 6 has no `sessionsDbUrl` and no cluster/sessions split, so for it the first two rows are one database, [elasticsearch](/settings#elasticsearch). The grants work out the same either way.

Every index name below is written with the default `arkime_` prefix. If you set a prefix of your own, change the patterns to match.

Each index is really an alias onto a versioned index, `arkime_files` onto `arkime_files_v30` for example, and `db.pl upgrade` makes a new version and moves the alias. The patterns below all end in `*` so that they cover both names and keep working across an upgrade. Don't tighten them to the bare alias.

## What each process needs
{: .subsection-header }

| Indices | capture | viewer on a capture node | central viewer |
|---|---|---|---|
| `sessions3-*` | **write** + create | read | **write** |
| `files`, `stats`, `dstats`, `fields`, `sequence` | **write** | read | **write** |
| `hunts`, `queries` | none | read | **write** |
| `history` | none | **write** + create | **write** + create |
| `featherprint*` (Arkime 7) | none | read | **write** |
| `users`, `views`, `lookups`, `shareables` | none | read | **write** |
| `notifiers`, `configs` | none | read | **write** |
| cluster | health, the sessions template | the same | the same, plus node stats for the ES/OS pages |
{: .table .table-bordered .table-striped .table-sortable }

Three things on that table are worth saying out loud, because none of them are obvious and each one cost a round of trial and error:

**capture needs to read a cluster level template.** On startup it fetches `_template/arkime_sessions3_template` to check the schema version. Without it capture exits with *"Couldn't load version information, database might be down or out of date"*, which sends you off looking at the wrong thing entirely.

**capture refreshes on exit, across the whole prefix.** It sends `POST /arkime_*/_refresh` so a viewer sees the last sessions immediately. That pattern is wider than the indices capture writes, so either allow refresh on `arkime_*`, or start capture with `--norefresh` and accept that the last sessions appear on the normal refresh interval instead.

**a sensor viewer reads the users index.** Even when every request arrives from the central viewer over s2s, the viewer still looks the user up to get their roles and permissions, so a read only grant on the users database is not optional.

## Elasticsearch vs OpenSearch
{: .subsection-header }

The two engines have genuinely different permission models, so the same role is not the same JSON. The roles below are written for OpenSearch 3 and Elasticsearch 9; privilege names have moved around over the years, so an older cluster may want a little more.

Both engines name the action they refused, which beats guessing. Elasticsearch says `action [indices:admin/mapping/put] is unauthorized ... granted by the index privileges [manage,all]`, OpenSearch says `no permissions for [indices:data/write/bulk]`. When Arkime logs a bare `security_exception` without the detail, repeat the call with `curl` as the same account to see the full reply.

| | Elasticsearch | OpenSearch |
|---|---|---|
| API | `_security/role` | `_plugins/_security/api/roles` |
| Index grants | `privileges` | `allowed_actions` |
| Names | a short fixed list: `read`, `write`, `create_index`, `view_index_metadata`, `monitor`, `maintenance`, `manage` | action groups like `crud`, `read`, `indices_monitor`, plus raw action names such as `indices:admin/aliases/get` |
| Bulk writes | covered by `write` | needs **cluster** level `indices:data/write/bulk` as well |
| Reading a template | covered by cluster `monitor` | needs `indices:admin/template/get` named explicitly |
{: .table .table-bordered .table-striped .table-sortable }

Two differences bite in practice.

**On OpenSearch, any role that writes needs `indices:data/write/bulk` at the cluster level**, on top of the index grants. Leave it out and writes fail with *no permissions for [indices:data/write/bulk]* even though the index permission looks right, because the check happens before the index is considered.

**On OpenSearch, `read` is narrower than it sounds.** It covers searching and getting documents, but not `indices:admin/aliases/get`, `indices:admin/mappings/get` or `indices:monitor/stats`, all of which the viewer calls at startup. Elasticsearch bundles the first two into `view_index_metadata` and the third into index level `monitor`.

The flip side is that Elasticsearch's cluster `monitor` is coarse: it is the privilege that lets capture read the sessions template, and it also allows `_cluster/state`. OpenSearch lets you name just the actions you want.

## Elasticsearch
{: .subsection-header }

Both engines keep **what is allowed** separate from **who is doing it**. A role is a named set of permissions and grants nobody anything on its own; an account is what Arkime puts in its config file and logs in with. You create both and attach one to the other, so everything below is two steps: three roles, then three accounts.

Run these as a user that can manage security, `elastic` or equivalent. Pick your own passwords.

### capture
{: .subsection }

```bash
curl -u elastic:PASS -XPUT 'http://localhost:9200/_security/role/arkime_capture' \
  -H 'Content-Type: application/json' -d '{
  "cluster": ["monitor"],
  "indices": [
    {"names": ["arkime_sessions3-*","arkime_stats*","arkime_dstats*",
               "arkime_files*","arkime_sequence*","arkime_fields*"],
     "privileges": ["read","write","create_index","view_index_metadata"]},
    {"names": ["arkime_*"], "privileges": ["maintenance"]}
  ]}'
```

The second block is only there for the refresh on exit. Drop it if you run capture with `--norefresh`.

### viewer on a capture node
{: .subsection }

```bash
curl -u elastic:PASS -XPUT 'http://localhost:9200/_security/role/arkime_viewer_node' \
  -H 'Content-Type: application/json' -d '{
  "cluster": ["monitor"],
  "indices": [
    {"names": ["arkime_sessions3-*","arkime_files*","arkime_fields*","arkime_stats*",
               "arkime_dstats*","arkime_sequence*","arkime_hunts*","arkime_queries*",
               "arkime_featherprint*","arkime_users*","arkime_views*","arkime_lookups*",
               "arkime_shareables*","arkime_notifiers*","arkime_configs*"],
     "privileges": ["read","view_index_metadata","monitor"]},
    {"names": ["arkime_history*"],
     "privileges": ["read","write","create_index","view_index_metadata","monitor"]}
  ]}'
```

### central viewer
{: .subsection }

```bash
curl -u elastic:PASS -XPUT 'http://localhost:9200/_security/role/arkime_viewer_central' \
  -H 'Content-Type: application/json' -d '{
  "cluster": ["monitor"],
  "indices": [
    {"names": ["arkime_*"],
     "privileges": ["read","write","create_index","view_index_metadata","maintenance"]}
  ]}'
```

### Creating the accounts
{: .subsection }

This is the second step, and the accounts are what go in Arkime's config. They are named after their roles here, so the `arkime_capture` below is not the role above being made twice, it is the login that uses it.

```bash
curl -u elastic:PASS -XPOST 'http://localhost:9200/_security/user/arkime_capture' \
  -H 'Content-Type: application/json' -d '{"password":"CHANGEME","roles":["arkime_capture"]}'
```

Repeat for `arkime_viewer_node` and `arkime_viewer_central`, then give each process its own credentials with [elasticsearchBasicAuth](/settings#elasticsearchBasicAuth), or [elasticsearchAPIKey](/settings#elasticsearchAPIKey). A users database on a separate cluster has its own [usersElasticsearchBasicAuth](/settings#usersElasticsearchBasicAuth).

## OpenSearch
{: .subsection-header }

### capture
{: .subsection }

```bash
curl -u admin:PASS -XPUT 'https://localhost:9200/_plugins/_security/api/roles/arkime_capture' \
  -H 'Content-Type: application/json' -d '{
  "cluster_permissions": ["cluster:monitor/health","cluster:monitor/main",
                          "indices:data/write/bulk","indices:admin/template/get"],
  "index_permissions": [
    {"index_patterns": ["arkime_sessions3-*","arkime_stats*","arkime_dstats*",
                        "arkime_files*","arkime_sequence*","arkime_fields*"],
     "allowed_actions": ["crud","create_index"]},
    {"index_patterns": ["arkime_*"], "allowed_actions": ["indices:admin/refresh*"]}
  ]}'
```

### viewer on a capture node
{: .subsection }

```bash
curl -u admin:PASS -XPUT 'https://localhost:9200/_plugins/_security/api/roles/arkime_viewer_node' \
  -H 'Content-Type: application/json' -d '{
  "cluster_permissions": ["cluster:monitor/health","cluster:monitor/main",
                          "indices:admin/template/get","indices:data/write/bulk"],
  "index_permissions": [
    {"index_patterns": ["arkime_sessions3-*","arkime_files*","arkime_fields*","arkime_stats*",
                        "arkime_dstats*","arkime_sequence*","arkime_hunts*","arkime_queries*",
                        "arkime_featherprint*","arkime_users*","arkime_views*","arkime_lookups*",
                        "arkime_shareables*","arkime_notifiers*","arkime_configs*"],
     "allowed_actions": ["read","indices_monitor",
                         "indices:admin/aliases/get","indices:admin/mappings/get"]},
    {"index_patterns": ["arkime_history*"],
     "allowed_actions": ["crud","create_index","read","indices_monitor",
                         "indices:admin/aliases/get","indices:admin/mappings/get"]}
  ]}'
```

`indices:data/write/bulk` is in the cluster list because this role writes `history`. Every query is logged, so a viewer that never writes doesn't exist and dropping it will bite you.

### central viewer
{: .subsection }

```bash
curl -u admin:PASS -XPUT 'https://localhost:9200/_plugins/_security/api/roles/arkime_viewer_central' \
  -H 'Content-Type: application/json' -d '{
  "cluster_permissions": ["cluster_monitor","indices:admin/template/get",
                          "indices:data/write/bulk"],
  "index_permissions": [
    {"index_patterns": ["arkime_*"],
     "allowed_actions": ["crud","create_index","indices_monitor",
                         "indices:admin/aliases/get","indices:admin/mappings/get"]}
  ]}'
```

### Creating the accounts
{: .subsection }

Same second step, one account per role. OpenSearch calls them internal users, and attaches roles with `opendistro_security_roles`.

```bash
curl -u admin:PASS -XPUT 'https://localhost:9200/_plugins/_security/api/internalusers/arkime_capture' \
  -H 'Content-Type: application/json' -d '{"password":"CHANGEME","opendistro_security_roles":["arkime_capture"]}'
```

## Things that will trip you up
{: .subsection-header }

**The `$internal` shortcut.** Every viewer tries to create a shortcut called `$internal` the first time it starts, which needs to add a field to the `lookups` mapping. A read only sensor viewer can't, and logs *"ERROR - creating the internal shortcut"* on every start. It is harmless, the viewer runs fine, and it stops once any viewer with write access to `lookups` has started once, so start your central viewer first and the sensors go quiet. If a sensor viewer has to be able to do it itself, give it `create_index` on `arkime_lookups*` for Elasticsearch, or `manage` if your Elasticsearch is older.

**The ES/OS admin pages need much more.** The viewer's OpenSearch/Elasticsearch pages delete indices, shrink them, reroute shards and change cluster settings. All of that goes well past the central viewer role above, which deliberately cannot do any of it. Those pages are already gated behind the `esAdmin` Arkime role; if you want them to work, that viewer needs a database account to match, and at that point you are close enough to a superuser that it is worth asking whether that viewer should be the one your analysts use.

**`db.pl` is not covered here.** `db.pl init`, `upgrade`, `expire` and friends create and delete indices, write templates and change settings, so they need far more than any of these roles. Keep using a privileged account for `db.pl` and give the long running processes the narrow roles.

**Watch the prefix patterns.** `arkime_*` matches the users indices too. If you give capture a `maintenance` or refresh grant on `arkime_*`, that is deliberate and narrow, but if you ever widen it to `crud` you have quietly handed capture your user accounts.

## Arkime 6 and Arkime 7
{: .subsection-header }

The roles are the same. Arkime 7 adds the `featherprint*` indices and the viewer entries above include them; on Arkime 6 those patterns simply match nothing, so the same role works on both and you don't need two versions of it.

Everything else is identical. The indices capture writes, the cluster template read, the refresh on exit and the users lookup on the sensor viewer are all unchanged between the two.

</div>
