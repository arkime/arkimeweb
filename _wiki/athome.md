---
title: Arkime@Home
description: "Run Arkime 7 on one machine at home: one container, no database to install, and a searchable record of everything on your network."
layout: wiki
permalink: "/athome"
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

<div class="full-height-container with-footer pt-3 pe-2 ps-2 pb-3 arch-scope" markdown="1">

# Arkime@Home
{: .section-header.mt-1 }

**(Since 7.0.0-rc4)** You can now install Arkime on one machine without OpenSearch/Elasticsearch. One image installs it all and runs
two processes: capture, which reads the packets off the wire, and viewer, which serves the web pages you search them from.

You set up Docker to run those two, and mount three directories: one for the pcap, one for the databases and one for your configuration.
Instead of OpenSearch/Elasticsearch, Arkime is configured to use [arkstore](arkstore), its new single host database for the sessions,
with SQLite supporting the other databases. It holds the same traffic in about a sixth of the disk and a third of the memory, and
searches come back quicker rather than slower. What you give up is the cluster, not the speed:
[no replicas, no failover, one disk that holds everything](arkstore#what-you-give-up).

{% include arch-svg.html %}

<style>
/* page-local: small plain glyphs for the three mounted directories. The labelled
   cylinders in arch-svg are too small to read at this size, so these carry their
   text outside the glyph. */
.ah-scope .ah-glyph { fill:var(--box); stroke:var(--box-stroke); stroke-width:1.3; }
.ah-scope .ah-glyph-top { fill:rgba(0,132,228,.18); }
.ah-scope .ah-glyph-db  { fill:rgba(102,182,137,.28); }
.ah-scope .ah-path { font-size:12.5px; font-weight:700; fill:var(--ink); text-anchor:start; }
.ah-scope .ah-what { font-size:10.5px; fill:var(--muted); text-anchor:start; }
</style>

<figure class="arch-fig ah-scope" style="max-width:680px">
<svg viewBox="0 0 704 236" role="img" aria-label="A copy of your traffic feeds one container running capture and viewer, which keeps everything in three directories on one disk">
  <rect class="chip chip-tap" x="4" y="102" width="142" height="32" rx="10"/>
  <text class="tap-t" x="75" y="118">Mirror, Tap or TZSP</text>
  <line class="flow-traffic" x1="150" y1="118" x2="180" y2="118" marker-end="url(#mo)"/>

  <rect class="machine" x="186" y="22" width="188" height="192" rx="14"/>
  <text class="m-title" x="280" y="40">one container</text>
  <line class="m-accent" x1="206" y1="50" x2="354" y2="50"/>
  <use href="#s-capture" x="205" y="64" width="150" height="37"/>
  <text class="m-sub" x="280" y="112">reads the packets off the wire</text>
  <use href="#s-viewer" x="205" y="134" width="150" height="37"/>
  <text class="m-sub" x="280" y="182">serves the pages you search</text>

  <line class="flow-out" x1="376" y1="82" x2="416" y2="82" marker-end="url(#mg)"/>
  <text class="ah-what" x="380" y="70">writes</text>
  <line class="flow-in" x1="416" y1="152" x2="376" y2="152" marker-end="url(#mb)"/>
  <text class="ah-what" x="380" y="140">reads</text>

  <rect class="machine" x="420" y="22" width="278" height="192" rx="14"/>
  <text class="m-title" x="559" y="40">/arkime on your disk</text>
  <line class="m-accent" x1="440" y1="50" x2="678" y2="50"/>

  <g>
    <path class="ah-glyph" d="M438 70 v22 a11 4 0 0 0 22 0 v-22"/>
    <ellipse class="ah-glyph ah-glyph-top" cx="449" cy="70" rx="11" ry="4"/>
    <text class="ah-path" x="472" y="76">raw</text>
    <text class="ah-what" x="472" y="92">the packets, months of them</text>
  </g>
  <g>
    <path class="ah-glyph" d="M438 124 v22 a11 4 0 0 0 22 0 v-22"/>
    <ellipse class="ah-glyph ah-glyph-db" cx="449" cy="124" rx="11" ry="4"/>
    <text class="ah-path" x="472" y="130">arkime-dbs</text>
    <text class="ah-what" x="472" y="146">sessions, users, views, hunts</text>
  </g>
  <g>
    <path class="ah-glyph" d="M440 172 h14 l6 6 v24 h-20 z"/>
    <text class="ah-path" x="472" y="184">etc</text>
    <text class="ah-what" x="472" y="200">your config, rules, dashboards</text>
  </g>
</svg>
<figcaption>One image, two processes, three directories. Getting the copy of your traffic on the left is the only part that takes real work.</figcaption>
</figure>


<div class="row g-2 mb-3" markdown="1">
<div class="col-md-6" markdown="1">
<div class="alert alert-info h-100 mb-0 py-2" markdown="1">
<span class="fa fa-play-circle me-1"></span>
See it before you build it: the [arkstore demo](https://demo7.arkime.com/arkstore/) is a real viewer with real sessions.
</div>
</div>
<div class="col-md-6" markdown="1">
<div class="alert alert-warning h-100 mb-0 py-2" markdown="1">
<span class="fa fa-exclamation-triangle me-1"></span>
A development snapshot: Arkime 7 is still a release candidate and arkstore is experimental. Fine for your own network.
</div>
</div>
</div>

## What you need
{: .subsection-header }

* **A Linux machine** with Docker. Two cores and 8 GB of memory is plenty for monitoring your home network. Everything has to live
  on a local disk. A NAS mount won't work, and neither will Docker Desktop on a Mac or Windows, because arkstore doesn't get the file
  locking it needs.
* **Disk for the packets.** The packets, not the sessions, are what fills a disk: a busy home network writes a few GB a day. 500 GB keeps
  months, and Arkime deletes the oldest when it runs low, so you can start with what you have.
* **A copy of your traffic.** The next section covers how to get one, which takes more work than the rest of this put together.

## Getting a copy of your traffic
{: .subsection-header }

Arkime can only see packets that reach it, so something has to send them. Pick whichever your network already supports:

* **A managed switch** with port mirroring, sometimes called SPAN. On your switch, mirror the port your router is on to the dedicated
  port your Arkime machine is plugged into, and Arkime sees everything crossing that link. That is an extra interface, on top of the
  normal one the machine always needs, because a mirror port only sends and you can't reach the machine over it.
* **A router that can forward.** Ubiquiti routers, for example, can send a copy over the network with TZSP. No mirror port, and no
  extra interface either, because the copy arrives as ordinary UDP on the normal interface.
  [Arkime on the UDR7](udr7) is a full worked example, and the same approach works on anything else that can send TZSP.
* **The machine's own traffic.** With no mirror and no spare switch, point Arkime at the machine's own interface. You see only what
  that machine sends and receives, which is enough to learn Arkime on.

With a mirror, or with the machine's own traffic, note the interface name (`ip link` lists them). It is `eth0` below.

With TZSP the interface name doesn't matter. Uncomment the `pcapReadMethod` line in the compose below and capture listens for the
packets on [tzspPort](settings#tzspPort) 37008 instead of reading a card.

## Setting it up
{: .subsection-header }

This example assumes `/arkime` is the partition you want everything on, which is where the disk you bought for the pcap should be.
Use whatever path suits you. Change the three on the left of the `:` in the volumes below and the rest follows.

Make the directories:

```bash
mkdir -p /arkime/etc /arkime/raw /arkime/arkime-dbs
```

`/arkime/raw` holds the pcap and `/arkime/arkime-dbs` holds both databases. `/arkime/etc` is where your own
[configuration file](settings), [rules](rules), [detections](detections) and dashboards go, along with the GeoIP files if you add them.
Arkime looks there first and then in the copies it ships, so nothing you put there is overwritten by an upgrade.

Everything Arkime keeps is in those three directories, so they are what you back up.

Save this as `docker-compose.yml`:

```yaml
services:
  arkime:
    container_name: arkime
    image: ghcr.io/arkime/arkime/arkime:snapshot-v7-ja4-latest
    command: /opt/arkime/bin/docker.sh capture-viewer --forever --add-admin
    network_mode: "host"
    user: root
    stop_grace_period: 60s
    environment:
      # the interface to watch, and the port to open the web page on
      - ARKIME__interface=eth0
      # OR if you want to receive tzsp uncomment the following
      # - ARKIME__pcapReadMethod=tzsp
      - ARKIME__viewPort=8005
      # the sessions on local disk, everything else in one file next to them
      - ARKIME__sessionsDbUrl=arkstore:///opt/arkime/arkime-dbs/arkstore
      - ARKIME__dbUrl=sqlite:///opt/arkime/arkime-dbs/arkime.sqlite
      - ARKIME__rootPlugins=arkstore.so
      # JA4+ fingerprinting. The image carries only its own architecture's file,
      # so the other one logs "plugin not found" and is ignored
      - ARKIME__plugins=ja4plus.amd64.so;ja4plus.arm64.so
      # one machine, so this one runs the hunts and the housekeeping
      - ARKIME__cronQueries=true
    volumes:
      - /arkime/etc:/opt/arkime/etc
      - /arkime/raw:/opt/arkime/raw
      - /arkime/arkime-dbs:/opt/arkime/arkime-dbs
    restart: unless-stopped
```

Then:

```bash
docker compose up -d
```

Open `http://<your-machine>:8005` and log in as **admin** / **admin**. Change that password: Settings, then Password.

That is the whole install. Nothing to initialize, and no second container to start first.

The image is the `-ja4` snapshot, which is the same Arkime with the [JA4+](/ja4) plugin in it. The fingerprints it adds, `tls.ja4` and the
rest, are what let you recognise the same client or server again when the ip and the port have changed.

## Your first look
{: .subsection-header }

Give it a few minutes of traffic, then open the viewer:

* **Sessions** lists what it has seen. The time range starts at the last hour, which is usually what you want here.
* Type `ip.dst == 8.8.8.8` in the search bar, or click any value in the table to build the expression for you.
* **SPI View** lists every field Arkime extracted with the commonest values under each, which is where to look when you don't yet
  know what you are looking for.
* Click a session to see the detail, and the packets themselves.

New sessions can take up to a minute to appear. Lower [arkstoreRefreshInterval](settings#arkstoreRefreshInterval) if you want them
sooner, at the cost of slower repeat searches.

## Keeping it running
{: .subsection-header }

Three things worth knowing on the first day:

* **Sessions are kept a year, packets until the disk is nearly full.** Both are settings:
  [arkstoreExpireDays](settings#arkstoreExpireDays) and [freeSpaceG](settings#freeSpaceG). Nothing to put in cron.
* **There are no replicas.** One disk holds it all, so copy `/arkime/arkime-dbs` somewhere else if it matters to you, see
  [Backups](arkstore#backups).
* **Check the disk after a week.** That tells you what your line costs in GB a day, and so how long you can keep.
* **`--forever` is what restarts a crash.** One container holds both processes, so it stays up while either of them lives and Docker's
  `restart:` can't see the other one go. `--forever` restarts whichever exits; `restart: unless-stopped` covers the machine rebooting.

<div class="alert alert-warning" markdown="1">
<span class="fa fa-exclamation-triangle me-1"></span>
**Testing with an old pcap file?** Sessions older than [arkstoreExpireDays](settings#arkstoreExpireDays) are deleted within the hour, so
a capture from a few years ago disappears a minute after the viewer starts and the Sessions page stays stubbornly empty. Add
`- ARKIME__arkstoreExpireDays=-1` to keep everything while you are playing.
</div>

## When you outgrow it
{: .subsection-header }

A second sensor, other people depending on it, or anything that has to survive a disk failing, means OpenSearch/Elasticsearch. The data
comes with you: [migrate.js](arkstore#moving-to-and-from-opensearchelasticsearch) copies the sessions across, and
[esProxy](arkstore#moving-without-a-gap) can fill the new database while this one keeps running.

Worth reading next: [Is it for you](arkstore#is-it-for-you) for what this shape gives up, [Settings](settings) for everything you can
change, and the [Docker guide](docker) for the other ways to run Arkime in containers.

</div>
