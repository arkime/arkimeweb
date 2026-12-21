---
title: Arkime@Home
description: "Run Arkime 7 on one machine at home: one container, no database to install, and a searchable record of everything on your network."
layout: wiki
permalink: "/athome"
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

# Arkime@Home
{: .section-header.mt-1 }

**(Since 7.0.0-rc4)** Arkime on one machine, with nothing else to install. One container holds everything: it watches your network,
keeps the packets, and gives you a web page to search months of them.

No OpenSearch, no Elasticsearch, no database to size or tune, because [arkstore](arkstore) keeps the sessions on the machine's own disk.
That is what makes this small enough to leave running on a spare box in a cupboard.

<div class="alert alert-info" markdown="1">
<span class="fa fa-play-circle me-1"></span>
Want to see what you get before you build anything? The [arkstore demo](https://demo7.arkime.com/arkstore/) is a real viewer with real
sessions in it.
</div>

<div class="alert alert-warning" markdown="1">
<span class="fa fa-exclamation-triangle me-1"></span>
Arkime 7 is still a release candidate and arkstore is experimental, so this uses a development snapshot. Good for your own network,
not for anything you would be upset to lose.
</div>

## What you need
{: .subsection-header }

* **A Linux machine** with Docker, left on. Two cores and 8 GB of memory is plenty for a home line. It wants a local disk &mdash; not a
  NAS mount, not Docker Desktop on a Mac or Windows, which don't give arkstore the file locking it needs.
* **Disk for the packets.** The packets, not the sessions, are what fills a disk: a busy home line writes a few GB a day. 500 GB keeps
  months, and Arkime deletes the oldest when it runs low, so you can start with what you have.
* **A copy of your traffic.** This is the only genuinely fiddly part, and it is the next section.

## Getting a copy of your traffic
{: .subsection-header }

Arkime can only see packets that reach it, so something has to send them. Pick whichever your network already supports:

* **A managed switch** with port mirroring, sometimes called SPAN. Mirror the port your router is on to the port your Arkime machine is
  on. Nothing to install, and it sees everything crossing that link.
* **A router that can forward.** Ubiquiti routers can send a copy over the network with TZSP, no mirror port needed &mdash;
  [Arkime on the UDR7](udr7) is a full worked example of exactly that, and the same approach works on other models.
* **The machine's own traffic.** No mirror, no spare switch? Point Arkime at the machine's own interface. You will only see that
  machine's traffic, which is a limited but real place to start.

Whatever you pick, note the interface name on the Arkime machine (`ip link` lists them) &mdash; `eth0` below.

## Setting it up
{: .subsection-header }

Three directories, one file, one command.

```bash
mkdir -p /arkime/etc /arkime/raw /arkime/arkime-dbs
```

`/arkime/raw` holds the packets, `/arkime/arkime-dbs` holds the sessions and everything else, and `/arkime/etc` is yours for config you
add later. Those three directories **are** your Arkime: back them up and you have lost nothing.

Save this as `docker-compose.yml`:

```yaml
services:
  arkime:
    container_name: arkime
    image: ghcr.io/arkime/arkime/arkime:snapshot-v7-latest
    command: /opt/arkime/bin/docker.sh capture-viewer --add-admin
    network_mode: "host"
    user: root
    stop_grace_period: 60s
    environment:
      # the interface to watch, and the port to open the web page on
      - ARKIME__interface=eth0
      - ARKIME__viewPort=8005
      # the sessions on local disk, everything else in one file next to them
      - ARKIME__sessionsDbUrl=arkstore:///opt/arkime/arkime-dbs/arkstore
      - ARKIME__dbUrl=sqlite:///opt/arkime/arkime-dbs/arkime.sqlite
      - ARKIME__rootPlugins=arkstore.so
      # keeps the memory arkstore uses to a bit over a GB
      - ARKIME__arkstoreMergeRows=250000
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

That is the whole install. There is no database to initialize, no schema to upgrade, and no second container waiting on a first.

## Your first look
{: .subsection-header }

Give it a few minutes of traffic, then open the viewer:

* **Sessions** lists what it has seen. The time range starts at the last hour, which is usually what you want here.
* Type `ip.dst == 8.8.8.8` in the search bar, or click any value in the table to build the expression for you.
* **SPI View** is the one to look at when you don't know what you are looking for yet &mdash; every field it extracted, with the
  commonest values under each, so you can see what your network actually talks to.
* Click a session to see the detail, and the packets themselves.

New sessions can take up to a minute to appear, which is the price of searches staying quick. See
[arkstoreRefreshInterval](settings#arkstoreRefreshInterval) if you want that sooner.

## Keeping it running
{: .subsection-header }

Very little to do, but three things are worth knowing on day one:

* **Sessions are kept a year, packets until the disk is nearly full.** Both are settings:
  [arkstoreExpireDays](settings#arkstoreExpireDays) and [freeSpaceG](settings#freeSpaceG). Nothing to put in cron.
* **There are no replicas.** One disk holds it all, so copy `/arkime/arkime-dbs` somewhere else if it matters to you, see
  [Backups](arkstore#backups).
* **Watch the first week's disk use** and you will know what your line costs in GB a day, which tells you how long you can keep.

<div class="alert alert-warning" markdown="1">
<span class="fa fa-exclamation-triangle me-1"></span>
**Testing with an old pcap file?** Sessions older than [arkstoreExpireDays](settings#arkstoreExpireDays) are deleted within the hour, so
a capture from a few years ago disappears a minute after the viewer starts and the Sessions page stays stubbornly empty. Add
`- ARKIME__arkstoreExpireDays=-1` to keep everything while you are playing.
</div>

## When you outgrow it
{: .subsection-header }

A second sensor, somebody else depending on it, or anything you need to survive a disk failing, means a real cluster &mdash; and nothing
is stranded when that day comes. [migrate.js](arkstore#moving-to-and-from-opensearchelasticsearch) copies the sessions into
OpenSearch/Elasticsearch, and [esProxy](arkstore#moving-without-a-gap) can fill the new one while this keeps running.

Worth reading next: [Is it for you](arkstore#is-it-for-you) for what this shape gives up, [Settings](settings) for everything you can
change, and the [Docker guide](docker) for the other ways to run Arkime in containers.

</div>
