---
title: arkstore
description: "Arkime with no database to run: arkstore keeps your sessions on the Arkime machine itself, in about a sixth of the disk, with most dashboards answering in under a second."
layout: wiki
permalink: "/arkstore"
copyLink: True
---

- TOC
{:toc}
{: .left-nav .d-none .d-sm-block .with-footer .wiki-toc }

<div class="collapse-btn d-none d-sm-block"
  onclick="toggleToc()">
  <span class="fa fa-angle-double-left">
  </span>
</div>

<div class="full-height-container with-footer pt-3 pe-2 ps-2 pb-3" markdown="1">

# arkstore
{: .section-header.mt-1 }

**(Since 7.0.0-rc4)** **Arkime with no database to run.**

arkstore keeps your sessions on the Arkime machine itself, so there is no cluster to size or tune and nothing else to keep running. The
sessions take **about a sixth of the disk** OpenSearch/Elasticsearch needs for the same traffic, so the machine you already have holds
months where it used to hold weeks.

Dashboards get quicker too. Over four months of one sensor's sessions, 66 of the 69 built-in dashboards reload in **under a second**
each while new sessions keep arriving. All 69 one after another take less than half as long as on OpenSearch/Elasticsearch, on about a
quarter of the memory. The first load after the viewer starts takes about as long on either.

Point [sessionsDbUrl](settings#sessionsDbUrl) at a directory and the sessions go there. Everything else &mdash; files, stats, fields, hunts,
history, Featherprint, users &mdash; stays wherever [dbUrl](settings#dbUrl) points, which can still be the cluster you run today. Point
`dbUrl` at a SQLite file as well and the whole of Arkime runs on one machine with **nothing else installed at all**.

<div class="alert alert-info" markdown="1">
<span class="fa fa-play-circle me-1"></span>
**Try it without installing anything.** The [arkstore demo](https://demo7.arkime.com/arkstore/) is the same sessions as the
[Arkime 7 demo](https://demo7.arkime.com/), searched out of arkstore instead of OpenSearch. Same Google sign-in, uploads off.
</div>

<div class="alert alert-warning" markdown="1">
<span class="fa fa-exclamation-triangle me-1"></span>
**arkstore is experimental in 7.0.0**, as is every database other than OpenSearch/Elasticsearch. Expect changes, and read
[Is it for you](#is-it-for-you) before you put data you care about in it.
</div>

## Is it for you
{: .subsection-header }

arkstore is for **one host that runs capture and the viewer together**: a small site, a home network, a lab, or a sensor with no cluster to
send to. Run OpenSearch/Elasticsearch when you need more than one host, high availability, or more than
one capture writing the same sessions.

What it needs:

Requirement | Why
------------|----
Capture, the viewer and `arkstoretool` on the **same host** | They read and write the same files directly, there is no server to connect to
A **local disk** | NFS and other network filesystems don't give arkstore the file locking it needs, and will corrupt it
**One** capture writing to it | One capture owns the directory; others read
{: .table .table-bordered .table-striped }

Several viewers, multies and `arkstoretool` can all read while capture keeps writing.

### What you give up
{: .subsection }

Everything below is a difference from OpenSearch/Elasticsearch by design, not a gap a later release will fill:

* **No replicas, no shards across machines, no snapshots.** One disk holds everything, and losing that disk loses the sessions. There is
  nothing to fail over to. [Back it up](#backups) yourself.
* **No high availability.** While the host reboots, nothing is searchable and nothing is captured.
* **No cluster to grow into.** Adding a second sensor means moving to OpenSearch/Elasticsearch, or giving the second sensor its own store
  and searching them separately. Arkime's [multi viewer](multihost) can search several hosts, but one store is never spread over two.
* **Searches use the viewer's memory and CPU.** With no separate database there is nothing between a heavy dashboard and the machine
  running capture. [arkstoreCacheMB](settings#arkstoreCacheMB) is how much it
  keeps between searches.
* **Sorting by anything but time stops at 2,000,000 sessions.** Sorted by time, or unsorted, a search or export can page through any
  number. Sorted by another field it pages with from and size up to two million, then fails with a result window error, as
  OpenSearch/Elasticsearch does at its own limit. The other [limits](#limits) are listed below.
* **A few numbers don't see what you added later.** Tags, hunt hits and detections added after a session was captured count everywhere you
  would expect: searching, filtering, grouping, exporting and session detail all see them. A handful of graph numbers &mdash; histograms,
  sorting, percentiles, and the smallest and largest value inside a group &mdash; read the session as capture wrote it, so a group's
  smallest and largest don't move when a session leaves it.
* **It is new.** OpenSearch/Elasticsearch has been Arkime's database for over a decade; arkstore arrived in 7.0.0-rc4. It is tested on every
  commit and has run on real sensor traffic, but it has not been run everywhere, for years, the way the other has.

How big is proven? A year of the sensor in the table below &mdash; 120M sessions in 15 GB &mdash; ran every built-in dashboard twice on a viewer limited
to 4 GB of memory, and never used 3. More than that should work the same way but hasn't been run yet, and the heaviest dashboards still
take tens of seconds the first time they read a whole year.

## The numbers
{: .subsection-header }

<style>
/* self contained: the chart carries the few colours it needs, so it does not
   depend on the architecture diagram styles being on the page */
.ns-scope {
  --ink:#1d2b3a; --muted:#5b6b7b; --rule:#cbd6e2;
  --blue:#0084e4; --green-d:#228C50;
}
.dark-theme .ns-scope { --ink:#e9eef3; --muted:#a4b4c4; --rule:#49525d; }
.ns-scope { margin:1.5rem auto; text-align:center; }
.ns-scope svg { width:100%; height:auto; display:block; margin:0 auto; }
.ns-scope figcaption { color:var(--muted); font-size:.85rem; margin-top:.35rem; }
.ns-scope svg text { font-family:inherit; dominant-baseline:central; }
.ns-scope .ah-row  { font-size:11.5px; font-weight:600; fill:var(--ink); text-anchor:end; }
.ns-scope .ah-unit { font-size:11px; font-weight:700; fill:var(--ink); text-anchor:start; }
.ns-scope .ah-key  { font-size:11px; fill:var(--muted); text-anchor:start; }
.ns-scope .ah-es   { fill:var(--blue); }
.ns-scope .ah-ark  { fill:var(--green-d); }
.ns-scope .ah-rule { stroke:var(--rule); stroke-width:1; }
</style>

<figure class="ns-scope" style="max-width:680px">
<svg viewBox="0 0 680 212" role="img" aria-label="Measured against OpenSearch on the same sessions: a sixth of the disk, dashboards reloaded in 14 seconds instead of 30, and under a quarter of the memory">
  <rect class="ah-es" x="188" y="6" width="10" height="10" rx="2"/>
  <text class="ah-key" x="204" y="12">OpenSearch/Elasticsearch</text>
  <rect class="ah-ark" x="368" y="6" width="10" height="10" rx="2"/>
  <text class="ah-key" x="384" y="12">arkstore</text>

  <text class="ah-row" x="172" y="44">Disk, 30.2M sessions</text>
  <path class="ah-es"  d="M188 36 h416 a4 4 0 0 1 4 4 v6 a4 4 0 0 1 -4 4 h-416 z"/>
  <text class="ah-unit" x="622" y="44">23.2 GB</text>
  <path class="ah-ark" d="M188 58 h63 a4 4 0 0 1 4 4 v6 a4 4 0 0 1 -4 4 h-63 z"/>
  <text class="ah-unit" x="263" y="66">3.7 GB</text>

  <line class="ah-rule" x1="188" y1="88" x2="660" y2="88"/>

  <text class="ah-row" x="172" y="114">69 dashboards, reloaded</text>
  <path class="ah-es"  d="M188 106 h416 a4 4 0 0 1 4 4 v6 a4 4 0 0 1 -4 4 h-416 z"/>
  <text class="ah-unit" x="622" y="114">30 s</text>
  <path class="ah-ark" d="M188 128 h192 a4 4 0 0 1 4 4 v6 a4 4 0 0 1 -4 4 h-192 z"/>
  <text class="ah-unit" x="392" y="136">14 s</text>

  <line class="ah-rule" x1="188" y1="158" x2="660" y2="158"/>

  <text class="ah-row" x="172" y="184">Memory after searching</text>
  <path class="ah-es"  d="M188 176 h416 a4 4 0 0 1 4 4 v6 a4 4 0 0 1 -4 4 h-416 z"/>
  <text class="ah-unit" x="622" y="184">9.8 GB</text>
  <path class="ah-ark" d="M188 198 h90 a4 4 0 0 1 4 4 v6 a4 4 0 0 1 -4 4 h-90 z"/>
  <text class="ah-unit" x="290" y="206">2.2 GB</text>
</svg>
<figcaption>Three of the rows below, drawn to scale. Each row has its own units, so compare the two bars in a row and not one row
against another.</figcaption>
</figure>

Measured on real traffic (one sensor, 30.2M sessions over 114 days) and on generated data:

&nbsp; | OpenSearch/Elasticsearch | arkstore
-------|--------------------------|---------
Disk, 30.2M real sessions | 23.2 GB | 3.7 GB, about 1/6
Disk, 11M generated sessions | 9.2 GB | 1.6 GB, about 1/6
Bytes a session | 770-830 | 120-155
69 built-in dashboards, first load | 29 s | 34 s
69 built-in dashboards, loaded again | 30 s | 14 s
The same, with `arkstoreCacheMB=4096` | | 11 s
Memory after searching | 9.8 GB | 2.2 GB
{: .table .table-bordered .table-striped }

The dashboard times are the total for all 69, one after another, on a 16 core machine with 28 GB that was capturing at the time: every
session it had, 31.2M over 117 days, with new ones arriving between loads. The first load is right after the viewer started, with
OpenSearch/Elasticsearch already running. The slowest to load again was Connections, 4 seconds on arkstore and 9 on
OpenSearch/Elasticsearch. Memory leaves out the system's file cache, which both use.

The sessions, fields and searches are the same in both. arkstore stores less because it only has to answer Arkime's queries, where a
general purpose search engine keeps extra copies of the data so it can answer anything.

It takes sessions about as fast as you can give them: around 30,000 a second when loading a backup, and around 21,000 a second when copying
from OpenSearch/Elasticsearch. One capture writing up to about 5,000 sessions a second should be fine, though we haven't run that rate for days; at
that rate it is worth checking [arkstoreMergeRows](settings#arkstoreMergeRows) against the memory you have.

## Turning it on
{: .subsection-header }

There is nothing to install. arkstore comes with Arkime, so the packages and the
[Docker image](docker#arkime-7-with-no-external-databases) already have it. (Building from source yourself? `easybutton-build.sh` and the
top level `make install` build it too, given SQLite 3.22 or later &mdash; 3.35 or later if you also want a `sqlite://`
[dbUrl](settings#dbUrl), see [RHEL 9 and SQLite](#rhel-9-and-sqlite).)

Sessions in arkstore, everything else in the cluster you already run:

```
[default]
sessionsDbUrl=arkstore:///opt/arkime/arkstore
dbUrl=https://es.example.com:9200
rootPlugins=arkstore.so
```

Everything on one machine, no external database:

```
[default]
sessionsDbUrl=arkstore:///opt/arkime/arkstore
dbUrl=sqlite:///opt/arkime/db/arkime.sqlite
rootPlugins=arkstore.so
```

<div class="alert alert-warning" markdown="1">
<span class="fa fa-exclamation-triangle me-1"></span>
**On RHEL 9 the second example won't work**, see [RHEL 9 and SQLite](#rhel-9-and-sqlite) &mdash; use Postgres for `dbUrl` there and keep
the sessions in arkstore.
</div>

The url names a local directory, which is created if it isn't there. [usersDbUrl](settings#usersDbUrl) falls back to `dbUrl`, so the second
example keeps the users in the same SQLite file. The SQLite and Postgres tables are created by the apps the first time they start, so there
is no `db.pl init` step; `db.pl` is for OpenSearch/Elasticsearch only. Capture, the viewer, multies and the tools all read these settings,
so set them in `[default]`, where capture, the viewer, the multies and the tools all get the same ones. The ES Admin page and the ES
health and stats tabs are only shown when OpenSearch/Elasticsearch is used.

### Who can read it
{: .subsection }

The store is made the way capture makes its PCAP: directories `0770` and files `0660`, less your umask. Capture's group, which the viewer
has to be in, reads and writes it; other accounts on the machine can't. A `catalog.sqlite` that is a symlink is refused.

<div class="alert alert-warning" markdown="1">
<span class="fa fa-exclamation-triangle me-1"></span>
**Upgrading from an earlier 7.0.0 snapshot?** A store made before this keeps the modes it was made with, which let every account on the
machine read your sessions. Close it:

```bash
chmod -R o-rwx /opt/arkime/arkstore
```

That upgrade also moves the files: `arkstore.js`, `arkstore.sessions.js` and `arkstore.node` are now in `/opt/arkime/common` and
`migrate.js` in `/opt/arkime/db`, which leaves `/opt/arkime/arkstore` free to be what it is on this page, a data directory. Installing
clears the old copies out for you.
</div>

### RHEL 9 and SQLite
{: .subsection }

**arkstore works on RHEL 9 and its rebuilds. A `sqlite://` [dbUrl](settings#dbUrl) does not.**

Capture needs SQLite 3.35 or later to write the cluster database; RHEL 9 ships 3.34.1, so the el9 packages are built with that turned
off. Everything arkstore needs is there &mdash; it wants 3.22, and the el9 packages carry `arkstore.so`, `arkstore.node` and
`arkstoretool` like every other target &mdash; and a `sqlite://` [usersDbUrl](settings#usersDbUrl) or
[Cont3xt dbUrl](settings#cont3xt-db-dbUrl) is fine too, because only capture's writing needs the newer SQLite.

So on RHEL 9, keep the sessions in arkstore and point `dbUrl` at Postgres, which is small enough to sit on the same machine, or at the
OpenSearch/Elasticsearch you already run:

```
[default]
sessionsDbUrl=arkstore:///opt/arkime/arkstore
dbUrl=postgresql://arkime:password@localhost:5432/arkime
rootPlugins=arkstore.so
```

Any other platform whose SQLite is older than 3.35 behaves the same way. The [Docker image](docker#arkime-7-with-no-external-databases)
is built on Debian and is not affected.

### Settings
{: .subsection }

Capture's writer and the viewer's searches have their own settings, all of them optional:

* The [capture settings](settings#arkstore) &mdash; how often capture saves what it has, and how much memory it may use tidying up
  afterwards. [arkstoreMergeRows](settings#arkstoreMergeRows), the one that sets that memory, takes a quarter of what the machine or
  container has, so an 8 GB machine lands near 2 GB on its own. Set it yourself if one machine runs more than one arkstore writer, since
  each takes its own quarter.
* The [viewer settings](settings#arkstore-viewer) &mdash; how many searches run at once, and
  [arkstoreCacheMB](settings#arkstoreCacheMB), how much the viewer keeps in memory, 2 GB by default. Searches use more on top of it while
  they run.
* [rotateIndex](settings#rotateIndex) can be `daily`, `weekly` or `monthly`, and `daily` is the best choice for most. Capture won't start
  with an hourly one: arkstore already keeps its files small, so hourly would only give each search more of them to open. Hourly indices
  you already have, or copied from OpenSearch/Elasticsearch, are still searched.

[arkstoreRefreshInterval](settings#arkstoreRefreshInterval) is how new a session has to be before a search can miss it, 60 seconds by
default, the same idea as an index's `refresh_interval`. Waiting is what makes repeated searches cheap, so lower it only if you need
captured-a-moment-ago sessions to show up at once.

## Limits
{: .subsection-header }

A sensor, or anyone who can send it traffic, decides much of what a session holds, so arkstore bounds what one session, search or
change can be. The numbers are mostly OpenSearch's own defaults, and each is refused with an error that says which one you hit:

* **Tagging stops at 1,000 at once.** Tag more than that in one go and nothing is tagged &mdash; "At most 1,000 tags can be added or
  removed at once". Do it in batches. A single session also can't pass 10,000 tags; one that already has them is skipped quietly, and
  the request still says it worked, so a session you have tagged thousands of times may not take a new one.
* **A session is stored up to 10,000 fields, 262,144 values and arrays of 65,536.** Past that the session isn't stored, the rest of the
  bulk still is. [esProxy](esproxy)'s tee drops a session over 16 MB.
* **Searches are bounded too.** A regexp or wildcard (or a prefix on a field that isn't a keyword) stops at 1,000 characters, a match at
  1,024 words, a list or shortcut at 65,536 values, and `_source` at 1,024 patterns. A regexp that would backtrack too much is run a
  slower way instead of failing; only a back reference past the limit gives up with "regexp is too costly".
* **A sensor can't name a field** `_id`, `node`, `firstPacket`, `lastPacket`, `index`, or anything starting with `_`.
* **Sorting by anything but time stops at 2,000,000 sessions**, as described above.

## Expiring old sessions
{: .subsection-header }

Old sessions go away on their own. The viewer deletes sessions older than [arkstoreExpireDays](settings#arkstoreExpireDays), **a year** by
default, checking once an hour. There is no cron entry to write and no [db.pl expire](settings#db) to remember.

Keep less, or more:

```
[default]
arkstoreExpireDays=90
```

`-1` or `0` keeps everything, until the disk fills. Whole indices are deleted, once their newest session is that old, so a daily index is kept
at least through its day.

<div class="alert alert-warning" markdown="1">
<span class="fa fa-exclamation-triangle me-1"></span>
**Loading an old pcap file?** Its sessions are older than a year, so they are deleted within the hour of the viewer starting and the
Sessions page stays empty. Set `arkstoreExpireDays=-1` while you are working with old captures.
</div>

A viewer has to be running for this to happen &mdash; it is the viewer that does it, a minute after it starts and every hour after that, so
a host with capture and no viewer never expires anything. Each viewer only deletes the sessions written under its own
[prefix](settings#prefix), so two Arkime instances sharing a directory leave each other's sessions alone.

Deleting sessions gives the disk back at once, there is nothing to compact or wait for afterwards.

### Expiring by hand
{: .subsection }

`arkstoretool expire` does the same job on demand &mdash; a one-off clear-out, a look at what would go, or a host that has no viewer to do
it. It deletes the sessions whose newest session is older than the days you give:

```bash
/opt/arkime/bin/arkstoretool /opt/arkime/arkstore expire 90
```

`--dry-run` after the days lists what it would delete without deleting it, and `arkstoretool <dir> delete <index>` deletes one index.

<div class="alert alert-warning" markdown="1">
<span class="fa fa-exclamation-triangle me-1"></span>
**`arkstoretool` ignores the prefix.** It expires every sessions index in the directory, whichever Arkime instance wrote it. Where a
directory is shared, use [arkstoreExpireDays](settings#arkstoreExpireDays) and leave the tool alone.
</div>

### Everything else
{: .subsection }

Sessions are not the only thing that ages out, and the rest is the same with or without arkstore:

* **PCAP** is capture's, not the database's. [freeSpaceG](settings#freeSpaceG) deletes the oldest pcap when the disk fills, as always. Keep
  it ahead of your session retention so sessions don't outlive their packets, and remember that Arkime does **not** support pcapDir and the
  store on the same filesystem.
* **History and detections** in a SQLite or Postgres cluster database are deleted once a day by the primary viewer, older than
  [historyWeeks](settings#historyWeeks) and [detectionsWeeks](settings#detectionsWeeks), 13 weeks each by default, `0` keeps them all. This
  is what `db.pl expire` does for OpenSearch/Elasticsearch, which doesn't reach a SQLite or Postgres database. One viewer has to be the
  primary for that to happen, so on a single host set [cronQueries](settings#cronQueries)`=true` &mdash; the same setting that runs hunts,
  periodic queries and Featherprint. It is never set for you. Expiring sessions does **not** need it.
* **Featherprint** records and alerts age out through its own settings, see [Featherprint](featherprint).

## Backups
{: .subsection-header }

There are none built in and there are no replicas, so plan for the disk failing. `export` writes the sessions as
OpenSearch/Elasticsearch bulk ndjson while capture and the viewer keep running, each index read as it was when its export started:

```bash
/opt/arkime/bin/arkstoretool /opt/arkime/arkstore export --tokens > /backup/arkstore-sessions.ndjson
```

`--tokens` keeps the `*Tokens` fields, which `load` needs back. Name indices after `--tokens` to export only some of them. Restore into an
empty directory, or one that doesn't have those indices:

```bash
/opt/arkime/bin/arkstoretool /opt/arkime/arkstore load --merge 1000000 /backup/arkstore-sessions.ndjson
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
it with the node Arkime uses:

```bash
/opt/arkime/bin/node /opt/arkime/db/migrate.js --help
```

Into arkstore and SQLite, from OpenSearch/Elasticsearch at `https://es:9200` with the default `arkime_` prefix:

```bash
/opt/arkime/bin/node /opt/arkime/db/migrate.js sessions https://es:9200 arkstore:///opt/arkime/arkstore
```

```bash
/opt/arkime/bin/node /opt/arkime/db/migrate.js cluster https://es:9200 sqlite:///opt/arkime/db/arkime.sqlite
```

```bash
/opt/arkime/bin/node /opt/arkime/db/migrate.js users https://es:9200 sqlite:///opt/arkime/db/arkime.sqlite
```

Back the other way, after `db.pl https://es:9200 init` there, swap the two urls:

```bash
/opt/arkime/bin/node /opt/arkime/db/migrate.js sessions arkstore:///opt/arkime/arkstore https://es:9200
```

`--prefix` and `--to-prefix` set the prefixes, `--indices 'sessions3-2612*'` picks indices (a comma list, `*` only), `--parallel n` copies n
indices at once and `--dry-run` lists what would be copied and writes nothing.

Give OpenSearch/Elasticsearch credentials as a file or in the environment, so they stay out of the process list and your shell history:

```bash
export ARKIME_ES_APIKEY=...          # or ARKIME_ES_BASIC=user:pass
/opt/arkime/bin/node /opt/arkime/db/migrate.js --apikey-file /etc/arkime/es.key sessions https://es:9200 arkstore:///opt/arkime/arkstore
```

`--apikey`, `--basic user:pass` and `user:pass@` in the url still work, with a warning. `--insecure` and `--ca file` are for
OpenSearch/Elasticsearch only &mdash; a Postgres certificate is always checked, so use that url's `sslmode` instead.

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
   sessionsDbUrl=arkstore:///opt/arkime/arkstore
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

`verify` checks every byte in the store against its checksum and exits 2 if anything is damaged, which makes it easy to run from cron.
Damage doesn't take searching down: the damaged part is logged once and read as missing. Anything a crash leaves behind is cleaned up the
next time capture writes.

## Docker
{: .subsection-header }

[Arkime 7 with no external databases](docker#arkime-7-with-no-external-databases) is a complete compose file: one container, capture and the
viewer together, sessions in arkstore and everything else in SQLite, with nothing else to run.

</div>
