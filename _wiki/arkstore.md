---
title: arkstore
description: "arkstore is Arkime's own sessions database for a single host: sessions in a column store on local disk instead of OpenSearch/Elasticsearch, about a sixth of the disk, and with a SQLite cluster database no external database at all."
layout: wiki
permalink: "/arkstore"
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

# arkstore
{: .section-header.mt-1 }

**(Since 7.0.0-rc4)** arkstore is Arkime's own sessions database, written in C, for one host. Sessions go into a column store on that host's
disk instead of OpenSearch/Elasticsearch, in about a sixth of the disk, and searches run in the viewer's own process.

Point [sessionsDbUrl](settings#sessionsDbUrl) at a directory and give capture the `arkstore.so` root plugin. Everything else &mdash; files,
stats, fields, hunts, history, Featherprint, users &mdash; stays wherever [dbUrl](settings#dbUrl) points, which can still be your cluster.
Point `dbUrl` at a SQLite file as well and Arkime runs on one machine with **no external database at all**: no OpenSearch, no Elasticsearch,
no Postgres, nothing to install, tune or keep up.

<div class="alert alert-warning" markdown="1">
<span class="fa fa-exclamation-triangle me-1"></span>
**arkstore is experimental in 7.0.0**, as is every database other than OpenSearch/Elasticsearch. Expect changes, and read
[Is it for you](#is-it-for-you) before you put data you care about in it.
</div>

## Is it for you
{: .subsection-header }

arkstore is for **one host that runs capture and the viewer together**: a small site, a home network, a lab, or a sensor with no cluster to
send to. It is not a small OpenSearch, it is a different trade. Run OpenSearch/Elasticsearch when you need more than one host, high
availability, or more than one capture writing the same sessions.

What it needs:

Requirement | Why
------------|----
Capture, the viewer and `arkstoretool` on the **same host** | They coordinate through SQLite's locking and mmap on the store itself, there is no server to talk to
A **local disk** | NFS and other network filesystems don't give SQLite's locking or mmap what they need, and will corrupt the store
**One** capture writing the store | Segments are written by the process that owns the directory
{: .table .table-bordered .table-striped }

Several viewers, multies and `arkstoretool` can read while capture writes, SQLite's locking keeps them in step.

### What you give up
{: .subsection }

Everything below is a real difference from OpenSearch/Elasticsearch, not a rough edge that will be smoothed off:

* **No replicas, no shards across machines, no snapshots.** One disk holds everything, and losing that disk loses the sessions. There is
  nothing to fail over to. [Back it up](#backups) yourself.
* **No high availability.** The host is the cluster. While it reboots, nothing is searchable and nothing is captured.
* **No cluster to grow into.** Adding a second sensor means moving to OpenSearch/Elasticsearch, or giving the second sensor its own store
  and searching them separately. Arkime's [multi viewer](multihost) can search several hosts, but one store is never spread over two.
* **Searches use the viewer's memory and CPU.** With no separate database there is nothing between a heavy dashboard and the machine
  running capture. The [caches](#settings) are what bound it.
* **Sorting by anything but time stops at 2,000,000 sessions.** Sorted by time, or unsorted, a search or export can page through any
  number. Sorted by another field it pages with from and size up to two million, then fails with a result window error, as
  OpenSearch/Elasticsearch does at its own limit.
* **A few aggregations read the stored values, not your later edits.** Tags, hunt ids and detections the viewer adds live in an overlay on
  top of the immutable segments. Filters, hits, `_source`, terms counts, cardinality, and sum, min, max, avg and value_count over all the
  hits use the overlaid values. Histograms, sorts, percentiles and the min and max inside a terms bucket use the segments' values, so a
  bucket's min and max don't shrink when a session leaves it.
* **It is new.** OpenSearch/Elasticsearch has been Arkime's database for over a decade and arkstore shipped in 7.0.0-rc4. It is tested in
  CI on every commit and has run on real sensor traffic, but it has not run everywhere, for years, the way the other has.

Sizes we have run. A year of the sensor below &mdash; 120M sessions, 15 GB of arkstore, a store about twice the machine's memory &mdash; ran
every system dashboard twice with the viewer held to 4 GB, peaking at 2.7 GB. Bigger stores should behave the same way but are untested, and
a search over all of a big store reads a lot of cold disk: tens of seconds for the heaviest dashboards on a year.

## What it costs and what it saves
{: .subsection-header }

Measured on real traffic (one sensor, 30.2M sessions over 114 days) and on synthetic data:

&nbsp; | OpenSearch/Elasticsearch | arkstore
-------|--------------------------|---------
Disk, 30.2M real sessions | 23.2 GB | 3.7 GB, about 1/6
Disk, 11M synthetic sessions | 9.2 GB | 1.6 GB, about 1/6
Bytes a session | 770-830 | 120-155
69 system dashboards, warm | 30.9 s | 1.2 s
69 system dashboards, cold | 40.7 s | 19.7 s
Memory while searching | ES 12.7 GB | viewer 2.9-4.0 GB
{: .table .table-bordered .table-striped }

The disk comes from keeping each field once, as dictionary codes under zstd, with no `_source` copy and no separate postings and doc values.

Loading runs at about 30,000 sessions a second on one process with merges, and the migration from Elasticsearch at about 21,000. One capture
writing up to about 5,000 sessions a second should be fine, though we haven't run that rate for days; at that rate set
[arkstoreMergeRows](settings#arkstoreMergeRows) for the memory you have.

## Turning it on
{: .subsection-header }

arkstore is built and installed with the rest of Arkime, so the packages and the
[Docker image](docker#arkime-7-with-no-external-databases) already have it. Building by hand needs glib, zstd, SQLite 3.22 or later and
node's headers; `easybutton-build.sh` and the top level `make install` do it for you. A SQLite [dbUrl](settings#dbUrl) additionally needs
capture built against SQLite 3.35 or later.

Sessions in arkstore, everything else in the cluster you already run:

```
[default]
sessionsDbUrl=arkstore:///opt/arkime/arkstore-data
dbUrl=https://es.example.com:9200
rootPlugins=arkstore.so
```

Everything on one machine, no external database:

```
[default]
sessionsDbUrl=arkstore:///opt/arkime/arkstore-data
dbUrl=sqlite:///opt/arkime/db/arkime.sqlite
rootPlugins=arkstore.so
```

The url names a local directory, which is created if it isn't there. [usersDbUrl](settings#usersDbUrl) falls back to `dbUrl`, so the second
example keeps the users in the same SQLite file. The SQLite and Postgres tables are created by the apps the first time they start, so there
is no `db.pl init` step; `db.pl` is for OpenSearch/Elasticsearch only. Capture, the viewer, multies and the tools all read these settings,
so set them in `[default]`.

Capture, the viewer and the tools must all be given the same urls, and the ES Admin page and the ES health and stats tabs are only shown
when OpenSearch/Elasticsearch is used.

### Settings
{: .subsection }

Capture's writer and the viewer's searches have their own settings, all of them optional:

* The [capture settings](settings#arkstore) &mdash; what capture buffers before writing a segment, and how its small segments are merged. A merge
  builds its segment in memory, about 4.5 KB a session, so the default `arkstoreMergeRows=1000000` peaks near 4.5 GB. On an 8 GB host
  taking thousands of sessions a second, set `arkstoreMergeRows=250000`, about 1.1 GB.
* The [viewer settings](settings#arkstore-viewer) &mdash; the search and load threads and the four caches. The viewer's memory while
  searching is mostly these caches, so they are where you bound it.

[arkstoreRefreshInterval](settings#arkstoreRefreshInterval) is how many seconds a search may lag capture's writes, the equivalent of an
index's `refresh_interval`, 60 by default. Between refreshes the same segments answer, so cached answers last and capture's small segments
are merged before anyone reads them.

## Expiring old sessions
{: .subsection-header }

Nothing removes old sessions by itself, the way [db.pl expire](settings#db) does for OpenSearch/Elasticsearch. Run `arkstoretool expire`
from cron. It deletes the sessions indices whose newest session is older than the days you give:

```bash
/opt/arkime/bin/arkstoretool /opt/arkime/arkstore-data expire 90
```

`--dry-run` after the days lists what it would delete without deleting it, and `arkstoretool <dir> delete <index>` deletes one index. A
daily cron entry is enough:

```
17 3 * * * /opt/arkime/bin/arkstoretool /opt/arkime/arkstore-data expire 90
```

Since each sessions index is a directory, deleting one is deleting its directory, and the space comes back at once.

Three other things age out on their own schedule, with or without arkstore:

* **PCAP** is capture's, not the database's. [freeSpaceG](settings#freeSpaceG) deletes the oldest pcap when the disk fills, as always. Keep
  it ahead of your session retention so sessions don't outlive their packets, and remember that Arkime does **not** support pcapDir and the
  store on the same filesystem.
* **History and detections** in a SQLite or Postgres cluster database are deleted once a day by the primary viewer, older than
  [historyWeeks](settings#historyWeeks) and [detectionsWeeks](settings#detectionsWeeks), 13 weeks each by default, `0` keeps them all. This
  is what `db.pl expire` does for OpenSearch/Elasticsearch, which doesn't reach a SQLite or Postgres database. One viewer has to be the
  primary for that to happen, so on a single host set [cronQueries](settings#cronQueries)`=true` &mdash; the same setting that runs hunts,
  periodic queries and Featherprint. It is never set for you.
* **Featherprint** records and alerts age out through its own settings, see [Featherprint](featherprint).

## Backups
{: .subsection-header }

There are none built in and there are no replicas, so plan for the disk failing. `export` writes the sessions as
OpenSearch/Elasticsearch bulk ndjson while capture and the viewer keep running, each index read as it was when its export started:

```bash
/opt/arkime/bin/arkstoretool /opt/arkime/arkstore-data export --tokens > /backup/arkstore-sessions.ndjson
```

`--tokens` keeps the `*Tokens` fields, which `load` needs back. Name indices after `--tokens` to export only some of them. Restore into an
empty directory, or one that doesn't have those indices:

```bash
/opt/arkime/bin/arkstoretool /opt/arkime/arkstore-data load --merge 1000000 /backup/arkstore-sessions.ndjson
```

The export includes the viewer's tags, hunts and deletes. Back up the cluster and users databases too, which hold your users, views,
hunts and history &mdash; for SQLite that is:

```bash
sqlite3 /opt/arkime/db/arkime.sqlite ".backup /backup/arkime.sqlite"
```

Copying the arkstore directory also works, with capture and the viewer stopped. [Copying to
OpenSearch/Elasticsearch](#moving-to-and-from-opensearchelasticsearch) is another kind of backup, and the one to use if you want the
sessions searchable somewhere else.

## Moving to and from OpenSearch/Elasticsearch
{: .subsection-header }

`migrate.js` moves sessions between OpenSearch/Elasticsearch and arkstore, and the cluster and users databases between any two of
OpenSearch/Elasticsearch, SQLite and Postgres. It only reads its source, and a SQLite source is opened read only and must already exist. Run
it with the node Arkime uses, from `/opt/arkime/arkstore`.

Into arkstore and SQLite, from OpenSearch/Elasticsearch at `https://es:9200` with the default `arkime_` prefix:

```bash
node migrate.js sessions https://es:9200 arkstore:///opt/arkime/arkstore-data
```

```bash
node migrate.js cluster https://es:9200 sqlite:///opt/arkime/db/arkime.sqlite
```

```bash
node migrate.js users https://es:9200 sqlite:///opt/arkime/db/arkime.sqlite
```

Back the other way, after `db.pl https://es:9200 init` there, swap the two urls:

```bash
node migrate.js sessions arkstore:///opt/arkime/arkstore-data https://es:9200
```

`--prefix` and `--to-prefix` set the prefixes, `--indices 'sessions3-2612*'` picks indices (a comma list, `*` only), `--parallel n` copies n
indices at once and `--dry-run` lists what would be copied and writes nothing. Authentication is `--apikey`, `--basic user:pass` or
`user:pass@` in the url, with `--insecure` or `--ca file` for TLS.

A run can be repeated. An index already in the target with as many sessions as the source is skipped, except the two newest
(`--check-days n`), because a session deleted in the source can make the counts agree while one is missing. An index whose count differs
gets only the sessions it lacks, found by id, so a stopped run picks up where it left off, a later run copies only what is new, and the tags,
hunts and deletes you made in arkstore stay. `--replace` deletes the index and copies it again instead, and is the only way to pick up
changes made in OpenSearch/Elasticsearch to sessions that were already copied.

Two things that don't come along: Cont3xt's database has its own `dbUrl` and stays where it is, and the `*Tokens` fields are left out going
to OpenSearch/Elasticsearch, which builds them with `copy_to`, and added going to arkstore. `cluster` also moves each node's file number
sequence forward so capture doesn't reuse a file number, and copies the tagger plugin's files. `users` includes Parliament's settings and
issues.

### Moving without a gap
{: .subsection }

To switch while capture keeps running, have [esProxy](esproxy) tee the new sessions into arkstore while the old indices are copied:

1. Point capture at esProxy, if it isn't already, and give esProxy a `[tee]` section:

   ```
   [tee]
   sessionsDbUrl=arkstore:///opt/arkime/arkstore-data
   ```

   Every session capture bulks to OpenSearch/Elasticsearch is also written to arkstore, and hunt updates follow it.

2. Copy the days before the tee started with `migrate.js sessions`, using `--indices` to skip today's, which the tee is filling. Running it
   again for today fills in anything the tee dropped, because the tee keeps the session ids, so they match.

3. Copy the cluster and users databases, then switch capture and the viewer to the new urls.

The tee runs in esProxy's node process, so give esProxy the memory `arkstoreMergeRows` needs; it takes the capture settings from its `[tee]`
section. A failed write is kept and tried again, and esProxy writes what it is holding when it is stopped with SIGTERM or SIGINT.

## arkstoretool
{: .subsection-header }

`arkstoretool` is the store from the command line, and works while capture and the viewer are running:

```
arkstoretool <dir> load [--types fields.ndjson] [--flush docs] [--merge maxRows] [--rename from:to] files...
arkstoretool <dir> export [--rename from:to] [--tokens] [index...]
arkstoretool <dir> merge [maxRows] [index]
arkstoretool <dir> indices
arkstoretool <dir> info <index>
arkstoretool <dir> verify
arkstoretool <dir> search <json|@file> [repeat]
arkstoretool <dir> update <json>
arkstoretool <dir> delete <index>
arkstoretool <dir> expire <days> [--dry-run]
```

`verify` reads every compressed block and checks its checksum, exiting 2 when a segment is damaged. Each block carries one, and a damaged
block is logged once and read as missing rather than taking the search down. Files a crash leaves behind are removed when an index is next
opened for writing.

## Docker
{: .subsection-header }

[Arkime 7 with no external databases](docker#arkime-7-with-no-external-databases) is a complete compose file: one container, capture and the
viewer together, sessions in arkstore and everything else in SQLite, with nothing else to run.

</div>
