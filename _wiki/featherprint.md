---
title: Featherprint
description: "Featherprint passively fingerprints every device on your network from the sessions Arkime already saves, keeps a record and change history per device, and raises detections when something new appears or changes."
layout: wiki
permalink: "/featherprint"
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

# Featherprint
{: .section-header.mt-1 }

Featherprint answers a question most networks can't: what is actually on it, and what changed.

It works out what each device is from the sessions Arkime already captured, so there are no agents to install, no extra sensors and nothing is
scanned or probed. If Arkime can see the traffic, Featherprint can fingerprint the device.

For every IP in the ranges you watch it keeps a record, notices when that record changes, and raises a
[detection](detections) for the changes you care about.

<img alt="A Featherprint device record" class="screenshot-img" src="assets/v7-featherprint.png" style="border-radius: 10px;" />

## What it watches
{: .subsection-header }

Six signals, all of them things devices announce on their own:

Signal | What it gives
-------|---------------
ARP | The MAC behind an IP, the most trustworthy source
DHCP | MAC, hostname and the vendor class a device asks with
DNS | Names from the traffic
mDNS | Bonjour names and the services a device advertises
NBNS | NetBIOS names
SSDP | UPnP server strings and device types
{: .table .table-bordered .table-striped }

When the same IP gives different MACs from different signals in one window, the higher ranked one wins, and a lower ranked one
never replaces a stored higher ranked MAC. The default ranking is ARP 3, DHCP 2, the session's own source MAC 1, and anything
else 0. Change it with `macSourceRank` in your own [rules file](#classifier-rules).

Every name goes to the device the name is about, not to whoever sent the packet. An mDNS answer is credited to the IP in its A or AAAA
records, falling back to the sender for a multicast answer, a NetBIOS name to the IP the NBNS record names, and an NBSTAT answer to
nobody, so a Mac that looks up the printer down the hall does not end up listed as a printer.

## Name precedence
{: .subsection-header }

A device can be known by several names at once, so Featherprint orders them and shows the one that best says which device it is. The name
a device chose for itself comes first &mdash; its DHCP hostname, then its mDNS name, then its NBNS name, then what DNS calls it. After
those come names many devices share, like `localhost`, `android`, `iphone`, `mac` or `workgroup`. After those come names nobody really
chose: Apple's UUID hostnames, a name built from the IP such as `10-177-0-14.`, and the NetBIOS browser name. SSDP headers sort last,
since they describe a product rather than name a device. Within a tier the most recently seen name wins.

The order decides what is shown, not what matches: `nameContains` and `nameMatches` in a [classifier rule](#classifier-rules) test every
name on the record, so a rule still fires on a name the list never displays.

A record keeps at most 100 names. When a device has more than that the generated ones are dropped first, so a chatty device cannot push
out its own hostname.

## Turning it on
{: .subsection-header }

List the ranges to watch in [[featherprint-subnet]](settings#featherprint-subnet) in the **viewer** config. Each line is a CIDR and the
flags for it, and the flags start from [[featherprint-defaults]](settings#featherprint-defaults) and are then overridden by each matching
range from the shortest prefix to the longest.

```
[featherprint-subnet]
10.0.0.0/8=ignore
10.1.0.0/16=alertOnNewIp,alertOnNewMac
192.168.0.0/16=alertAll,-alertOnChangeName
```

So a `/8` can be ignored while a `/16` inside it is still watched, and `alertAll` can be taken back one flag at a time with a `-`.

With no entries at all the monitor idles and nothing is tracked, but [on demand lookups](#on-demand-lookups) still work.

The monitor runs on the **primary viewer**, the same one that runs periodic queries and hunts, so only one node does the work no matter
how many viewers you have. [featherprintMonitorEnabled](settings#featherprintMonitorEnabled) turns it off.

## A device record
{: .subsection-header }

Each watched IP gets one record holding its MAC and the history of MACs it has had, the names it has been seen under and where each name
came from, the services it advertises, its DHCP and SSDP attributes, and a [classification](#classifier-rules) such as `printer`,
`smart_tv` or `raspberry_pi`.

Alongside it is a change history, so a device that moved MAC three times shows all three, not just the latest.
[featherprintHistoryLimit](settings#featherprintHistoryLimit) caps how much is kept.

## Detections
{: .subsection-header }

A change raises a [detection](detections) when the IP's `alertOn*` flag is set, on the newest session that shows the change, so it is
triaged on the Featherprint page's Detections tab like anything else.

Flag | Rule | Severity
-----|------|---------
`alertOnNewIp` | `featherprint.newIp` | info
`alertOnNewMac` | `featherprint.newMac` | info
`alertOnNewName` | `featherprint.newName` | info
`alertOnNewService` | `featherprint.newService` | info
`alertOnChangeMac` | `featherprint.changeMac` | medium
`alertOnChangeIp` | `featherprint.changeIp` | low
`alertOnChangeName` | `featherprint.changeName` | low
`alertOnChangeDevice` | `featherprint.changeDevice` | medium
{: .table .table-bordered .table-striped }

`alertAll` sets all eight. The two mediums are the ones worth looking at first: an IP that moved to another MAC, and a device whose
classification changed, like a printer that now looks like a laptop.

Detections need [detectionsDb](settings#detectionsDb) on. Without it only [featherprintNotifier](settings#featherprintNotifier)
hears about changes, as a sentence like
`featherprint: 10.0.0.5 moved from MAC aa:bb:cc:00:00:01 to aa:bb:cc:00:00:02 (via arp)`.

## Classifier rules
{: .subsection-header }

Classification is a list of rules, **first match wins**, so specific devices come before generic classes.

Arkime ships `default.featherprint.yml` in `/opt/arkime/share` and replaces it on every upgrade, so put your own rules in a file of your own in
`/opt/arkime/etc`, for example `/opt/arkime/etc/local.featherprint.yml`. Any `*.featherprint.yml` in
[featherprintRulesFiles](settings#featherprintRulesFiles) is loaded, and `default.*` is always consulted **last**, so your rules win and your
`macSourceRank` replaces the shipped one.

A rule is a `class` and one or more clauses. Clauses listed directly on a rule must all match, and `anyOf:` holds clauses where any one will do.

Clause | Matches when
-------|-------------
`hasService` | The device advertises that service type, with mDNS types normalized (`_ipp._tcp`, lowercased, `.local` stripped) and UPnP URNs kept as is
`nameContains` | Any discovered name contains the string, ignoring case
`nameMatches` | Any discovered name matches the regex, ignoring case
`dhcpVendorClassMatches` | The DHCP vendor class matches the regex
`ssdpServerMatches` | An SSDP `SERVER` header matches the regex
`ssdpUsnMatches` | An SSDP USN matches the regex
`macPrefixIn` | The MAC starts with one of the listed OUIs, like `b8:27:eb`
{: .table .table-bordered .table-striped }

```yaml
classify:
  - class: apple_tv
    anyOf:
      - nameContains: apple-tv
      - nameContains: appletv

  - class: office_printer
    hasService: _ipp._tcp
    nameMatches: ^hp-
```

The second rule needs both clauses, the first needs either name.

## On demand lookups
{: .subsection-header }

Any IP can be fingerprinted from the Featherprint page without being in a watched range, which is useful for a one off question about an
address you don't track. [featherprintLookupLimit](settings#featherprintLookupLimit) caps how many sessions one lookup reads.

## Who can see it
{: .subsection-header }

Set `hideFeatherprint` on the users and roles that shouldn't see the page or its APIs.

This matters more than it looks: **a forced expression does not filter Featherprint devices**. A user limited to one subnet by a forced
expression still sees every device, so hide the page from them rather than assuming the expression covers it.

## Tuning the monitor
{: .subsection-header }

The defaults suit most installs. Reach for these when the monitor can't keep up, or when you first turn it on and want it to catch up faster.

Setting | Default | What it does
--------|---------|-------------
[featherprintInterval](settings#featherprintInterval) | 300 | Seconds between runs
[featherprintInitialLookbackDays](settings#featherprintInitialLookbackDays) | 7 | How far back the first run reads
[featherprintChunkSec](settings#featherprintChunkSec) | the interval | Seconds of traffic per chunk
[featherprintMaxChunksPerTick](settings#featherprintMaxChunksPerTick) | 12 | Chunks per run, so a backlog is worked through a bit at a time
[featherprintSafetyLag](settings#featherprintSafetyLag) | `dbFlushTimeout + 80` | How far behind now to stay, so sessions capture hasn't flushed yet aren't missed
[featherprintLookupLimit](settings#featherprintLookupLimit) | 10000 | Sessions read by one on demand lookup
[featherprintHistoryLimit](settings#featherprintHistoryLimit) | 50 | Change history entries kept per device
{: .table .table-bordered .table-striped }

</div>
