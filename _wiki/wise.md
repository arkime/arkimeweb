---
title: WISE
description: "WISE (With Intelligence See Everything) enriches Arkime sessions with threat intel and your own data from dozens of sources."
layout: wiki
permalink: "/wise"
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

# WISE - With Intelligence See Everything
{: .section-header.mt-1 }

WISE is a framework for integrating data feeds into Arkime. The data feeds can be sourced from local files, remote URLs, or commercial services such as OpenDNS, Emerging Threats Pro, and others. The data feeds can set almost any Arkime field or even create new Arkime fields. Think of WISE as the next and better version of the tagger plugin.

WISE requires a plugin be installed on each arkime-capture instance, another plugin for each viewer instance and that a wiseService process be running. The wiseService process can be shared by multiple arkime-capture servers, even if they are in different arkime clusters. Choosing the machine that the wiseService runs on is important and the networking setup is crucial. The arkime-capture process connects to the wiseService AND the wiseService will need to reach out to any commercial services (if configured). All lookups are double cached, first in the wiseService so the remote service isn't queried too often and then in the arkime-capture process for load reduction. Maximum cache times and number of items are configurable.

WISE was first available with Arkime 0.11.3

## Installation
{: .subsection-header }

The wiseService is the proxy and aggregator between arkime-capture and the various data sources. All the arkime-capture processes need to be able to reach it. If using external or commercial services then wiseService also needs to be able to reach those services. So pay attention to the networks available and machine setup.

* Pick a host on the correct networks and install Arkime, wiseService lives in `/opt/arkime/wiseService`
* Initial install can be done with `/opt/arkime/bin/Configure --wise`.

You'll want to visit the [settings page](settings#wiseService).

### Caching
{: .subsection }

WISE uses multiple caches to speed up queries.

The wise.so plugin caches all results returned by wiseService, documented [here](/settings#wise).
This cache will have all recent results, no matter the wise data source, so that the capture process doesn't need to communicate with wiseService for reoccurring traffic.

The wiseService also caches all results returned by external sources, documented [here](/settings#wisemaxcache)

## WISE UI
{: .subsection-header }

There is a WISE User Interface to view/edit/delete your WISE Sources and to update your WISE configuration and cache. It also allows a user to query and view statistics about your configured WISE Sources.

To build and run the WISE UI, check out our [README](https://github.com/arkime/arkime/blob/main/wiseService/README.md).

### Editing the config from the web page
{: .subsection }

Start wiseService with `--webconfig` to let a user with the wiseAdmin role change the WISE config and source files from the Config page.
Every save needs a config code: the code given with `--webcode <code>`, or the user's own TOTP code.
After 10 wrong codes a user waits up to 15 minutes before the next try.

**(Since 7.0.0-rc3)** Even a trusted wiseAdmin can't make WISE read any file or reach any host.
Any url, host or file path the page adds or changes must be listed in the **trust file**.
Settings already in the WISE config file keep working, someone with access to the server wrote them.

* The trust file is `/opt/arkime/etc/wise.webconfig.yml`, or the file given with `--webconfig-trust <file>`. It can only be set on the command line, and WISE reads it when it starts.
* Without the file WISE trusts the hosts `localhost`, `127.0.0.1` and `::1`, and the directory `/opt/arkime/etc/wise`.
* `make install` puts a sample in `/opt/arkime/etc/wise.webconfig.yml.sample`.

```yaml
# Hosts that sources may use: exact names, *.example.com for every name under
# example.com, IPs and CIDRs. * trusts every host.
hosts:
  - localhost
  - 127.0.0.1
  - ::1
  - "*.intel.example.com"
  - 10.1.0.0/16

# Directories that source files and certificates may be in, absolute paths.
# / trusts every directory.
dirs:
  - /opt/arkime/etc/wise
```

A list left out of the file keeps its default, an empty list trusts nothing.
WISE logs the hosts and directories it trusts when it starts, and warns if the file trusts every host or directory.

What the page checks:

* **Hosts** must match an entry exactly, or a `*.domain` or CIDR entry, so `localhost` does not match `localhost.example.com`.
  Urls, hosts and ports must be plain: a port is only digits, a host is `host`, `host:port` or an IPv6 address.
  memcached, redis-sentinel and redis-cluster urls must be in their documented form, with no `@ , / \ ? #` in a password typed on the page.
  A url source's `urlScrapePrefix`, the match and `urlScrapeSuffix` are checked together as the url it will fetch.
* **Paths** must be absolute, with no `..`, and in a trusted directory. Files and directories linked into a trusted directory work.
  The page can never view, create or save a file that really is in the Arkime code directories or the `sourcePath` directory, or is the WISE config file or the trust file.
* **Locked settings:** the auth settings, the users db and its TLS settings, and `sourcePath` can only be changed in the config file, and show a lock on the page.
  The other wiseService settings, like `port` and `keyFile`, and the cache hosts and paths are checked like a source's.
* **Hidden secrets:** the page never shows passwords and keys. When a source moves to a new host or port, its hidden password or key must be typed again before the save is allowed. A new path on the same host keeps it.
* **TLS:** turning off certificate checks, or a new CA, client cert or client key, needs every host of the source to be trusted.

## WISE Configuration Gallery
{: .subsection-header }

View the [WISE Config Gallery](wise-configs) to browse for ideas or contribute your own!

## What does WISE know?
{: .subsection-header }

WISE is http query-able so you can verify what it knows.

The supported types are:

* ip
* email
* md5
* domain
* url

### Query Source
{: .subsection }

`/[sectionname]/[type]/[value]`

Query a particular source

### Query all Sources
{: .subsection }

`/[type]/[value]`

Query all sources

### Display all values for Source
{: .subsection }

`/dump/[sectionname]`

Display all elements for a particular source

## Known Issues
{: .subsection-header }

* When configured, if wiseService is down, arkime-capture will not start (current running are fine)

</div>
