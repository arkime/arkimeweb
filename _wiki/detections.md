---
title: Detections
description: "How Arkime detections work: finding and triaging them, setting up where they go, and writing your own."
layout: wiki
permalink: "/detections"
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

# Detections
{: .section-header.mt-1 .no_toc }

**(Since 7.0.0-rc3)** A detection is Arkime telling you something on the network is worth a look:
a scan of your web servers, a request shaped like a known exploit, an alert from Suricata, or anything your team writes a rule for.
Each one has a severity, a message saying what happened, the evidence behind it, and links to the sessions it was raised on.
You find, group and triage them on the **Detections** page.
If your team works detections in a SOAR or SIEM instead, your admin may have hidden the page; the `detection.*` session fields can still be searched.

Arkime isn't trying to replace your favorite alert or IDS tool.
If you already run Suricata, Zeek or another IDS, keep it; the [Suricata plugin](settings#suricata) shows Suricata's alerts here as detections.
Detections are for those who aren't running a separate tool yet, so the capture they already have can raise alerts too.
We just want to make it easier for folks to get started: turn on a sample or write a rule, and its alerts show up beside the sessions that raised them.
It also doesn't do everything a typical IDS does.
Rules and Sigma rules match the fields Arkime already parses from each session, like hosts, URIs, user agents, certificates and DNS answers,
rather than the bytes, so they have no equivalent of the `content:` and `pcre:` keywords of Suricata and Snort rules.
For payload matching use [Yara](#yara) or a hunt, both of which can raise detections, or run Suricata beside Arkime and let the Suricata plugin bring its alerts in.

The page has three parts: [using detections](#for-users) for analysts, [setting them up](#for-admins) for admins
and [writing detections](#for-creators) for rule and script authors.

<img alt="Detections page screenshot" class="screenshot-img detections" />

## How it works
{: .subsection-header }

1. **Capture watches the traffic.** While it parses sessions, the detections it has loaded look for what they know about,
   like your rules files and scripts and Suricata alerts.
2. **A match becomes a detection.** It gets a severity (high, medium, low or info), a message for the analyst and the evidence, such as the request or the answer.
3. **Repeats are counted, not repeated.** The same thing seen again, like one client scanning hundreds of servers, adds to the detection's count
   instead of filling the page with copies.
4. **Sessions are linked both ways.** A detection opens the sessions it was raised on, and those sessions can be searched by `detection.rule`.
5. **You triage it.** Escalate what needs action, mark Needs Tuning when the rule needs work, archive what doesn't. Everyone shares the same status and history.

Admins decide which detections run, where they are saved and where they are forwarded, see [For admins](#for-admins).

## For users
{: .subsection-header }

### The Detections page
{: .subsection }

Open **Detections** in the top menu. If it isn't there, your admin may have hidden it because your team handles detections in a SOAR or SIEM, or set `hideDetections` for you;
you can still search sessions by `detection.rule`, `detection.severity`, `detection.id` and `detection.cnt` and use the Detections dashboard.
The page has two views:

* **Records** lists each detection record, newest first. A record's **Count** is how many times it was seen, its **First Seen** and **Last Seen** are the packet times of the first and last.
* **By Rule** groups the records by rule, with each rule's name, how many records and how many times it fired. Click a rule to see its records, or a column header to sort by it.

The search starts as `status != archived`, so New, Escalated and Needs Tuning records show. Click a severity count above the list to add that severity to the search.
The time range works like the Sessions page, a record shows when it was seen at any time in the range.
Drag a column's edge to resize it, double-click to reset it.

Click <span class="fa fa-plus-circle"></span> on a record to see its details: the rule's category, ruleset, reference, definition (the expression, fields or bpf of a rules file rule, as it was when it fired), CVEs and MITRE ATT&CK techniques,
the evidence that raised it, the community id, its triage history and **View sessions**,
which opens the Sessions page on the sessions the detection was raised on.

### Searching
{: .subsection }

The search box takes expressions like the Sessions page, with autocomplete for the field names and for the values of fields like rule, ruleset, category and node.

Field | What it matches
------|----------------
rule | The rule id, for example `myorg.admin-login`
rule.name | Words in the rule name
ruleset | The ruleset, for example `myorg` or `suricata`
category | The rule category
message | Words in the message
severity | `high`, `medium`, `low` or `info`
status | `new`, `escalated`, `tuning` or `archived`
triage.user | Who last triaged it
ip, ip.src, ip.dst | Either side, the source or the destination, an ip or a cidr
port, port.src, port.dst | Either side, the source or the destination port
protocol | `tcp`, `udp`, ...
community_id | The session's community id
node | The capture node that raised it
scope | `session`, `src`, `dst`, `pair` or `global`
vulnerability | A CVE id
mitre | A MITRE ATT&CK technique id
count | How many times it was seen
id | A detection id
{: .table .table-striped .table-sm .mb-4 }

Some examples:

* `severity >= medium && ip == 10.0.0.0/8`
* `ruleset == myorg && status != archived`
* `rule == [myorg.admin-login, myorg.ssh-guessing] && ip.dst == 10.1.2.3`
* `message == *scan* && count > 10`
* `mitre == T1190 || vulnerability == CVE-2026-*`

Because severity 1 is the highest, `severity >= medium` means medium or high.

### Detections on sessions
{: .subsection }

A session keeps each detection raised on it, with its rule, record id and severity, the way it keeps each certificate.
Search them on the Sessions, SPI View and SPI Graph pages:

* `detection.rule == myorg.*` the sessions any of your `myorg.` rules fired on
* `detection.severity <= 2` the sessions with a high or medium detection
* `detection.id == 23w45-r4ryy_oES8a9j2PZbsut2g` the sessions of one detection
* `detection.cnt > 1` the sessions with more than one detection

Session detail has a **Detections** card after General, most severe first, with each rule's severity, name, message and triage status.
The rule name opens **By Rule** for that rule in the time range you're looking at, the status opens that record,
and a session with several records has **Open All in Detections** links to see them as records or by rule.
With `hideDetections` the card only shows the rules and their severity.

Detections aren't filtered by a user's forced expression, so an admin should turn on **Hide Arkime Detections** (`hideDetections`) on the Users page for the users and roles with a forced expression that shouldn't see every detection. It hides the Detections page and its APIs.

### Triage
{: .subsection }

Select records with the checkboxes, optionally write a comment, and pick **Escalate**, **Needs Tuning**, **Archive** or **Mark New** from **Set Status**, or **Comment Only** to add the comment without changing the status.
Triage is shared by everyone, every change is kept in the record's triage history with who made it and when.
A record keeps its status when capture sees it again, only its count and last seen change.
You need one of the [detectionsTriageRoles](settings#detectionsTriageRoles) roles to triage, by default `arkimeAdmin`.

On a multi viewer the page shows the detections of every cluster, the cluster picker beside the search box limits it to some.

### The Detections dashboard
{: .subsection }

The **Arkime** page has a **Detections** dashboard in its Analysis folder. It charts the sessions a detection was raised on: the rules over time, severities, top and new rules, the sources and targets that tripped the most rules, and the sessions themselves. It searches sessions, not the detection records, so its counts are sessions and a session raised by several rules counts once for each of them in the rule widgets.

## For admins
{: .subsection-header }

### Turning it on
{: .subsection }

Detections need the detections indices, so run `db.pl http://ESHOST:9200 upgrade` after installing 7.0.

Capture loads every detection in [detectionsDir](settings#detectionsDir) without it being listed anywhere.
To add a detection, copy its file into `/opt/arkime/etc/detections`; to remove one, delete it or name it in [disableDetections](settings#disableDetections).
The sample detections included with Arkime are installed in `/opt/arkime/share/detections/samples` and are off until you turn them on.
To turn one on, symlink it into `etc/detections` so upgrades update it, for example `ln -s /opt/arkime/share/detections/samples/iis2bleed.so /opt/arkime/etc/detections/`.
To turn them all on, set [detectionsDir](settings#detectionsDir) to `/opt/arkime/etc/detections;/opt/arkime/share/detections;/opt/arkime/share/detections/samples`.
To change a sample rules file, copy it into `etc/detections` instead and edit the copy.
In Docker, `etc/detections` is inside the `/opt/arkime/etc` you already mount.

File | What it is | Needs
-----|------------|------
`*.so` | A C detection | Nothing
`*.rules.yml` | A [rules file](rulesformat) with `detect:` blocks | Nothing, reloaded when it changes
`*.sigma.yml` | [Sigma rules](#sigma-rules) for network traffic | Nothing, reloaded when it changes
`*.py` | A [Python](python) script | `disablePython=false`
`*.lua` | A [Lua](lua) script | `lua.so` in `plugins`
{: .table .table-striped .table-sm .mb-4 }

These are the sample detections included with Arkime:

File | Rules | What it finds
-----|-------|--------------
`tls-weak-cipher.rules.yml` | `arkime.tls-weak-cipher` | A server picked a NULL, export, RC4, DES or anonymous TLS cipher (medium)
`krb5-weak-ticket.rules.yml` | `arkime.krb5-weak-ticket` | A Kerberos ticket encrypted with RC4, DES or 3DES, what Kerberoasting asks for (medium)
`iis2bleed.so` | `iis2bleed.*` | CVE-2026-145705, IIS 8.3 short name probes (low, medium for .CON), a request Range of only open ended ranges (medium), and over HTTP/2 a multipart 206 to them, a 206 after a short name 404 or a Content-Range ending below its start (high). Short name requests only to `$internal` servers unless `iis2bleedAllDirections=true`
`tcp-ip-options.so` | `arkime.tcp-ip-options-*` | CVE-2026-98432, TCP SYNs with IPv4 options (medium), a server echoing them (medium) and a SYN-ACK leaking memory in them (high)
`exe-from-ip.rules.yml` | `arkime.exe-from-ip` | An executable downloaded over plain HTTP from a bare internet IP address, a common way malware stages its next part, skipping Windows Delivery Optimization downloads from a Microsoft Connected Cache (info)
{: .table .table-striped .table-sm .mb-4 }

`iis2bleed.py` is the same detection as `iis2bleed.so` written in Python, turn on only one.

`nemesiis.lua`, for NemesIIS, CVE-2026-142748, needs `lua.so` in `plugins`.
It raises `nemesiis.breakout` (high) for a typographic quote followed by a line separator in a request, the Visual Basic breakout, and `nemesiis.chain` (medium) for the cookieless token or WinSxS path of the public exploit with `...` or `\..` traversal.
A 2xx or 500 answer to either is `nemesiis.answered` (high), and `nemesiis.winsxs-scan` and `nemesiis.tool` (medium) are a client asking for several WinSxS folders and the public tools' user agents.
Requests are only looked at to `$internal` servers unless `nemesiisAllDirections=true`.

A file capture can't load, like a `.py` when Python is off or a `.lua` without `lua.so`, is logged at startup so it isn't silently missing.
If the database hasn't been upgraded yet, capture logs that it isn't saving detections to it and the Detections page says to run `db.pl upgrade`.
Until then the viewer keeps working with the old database: users and shortcuts can still be edited, and the settings it can't store yet, like **Hide Arkime Detections** and system shortcuts, ask for the upgrade.
New or changed `.so`, `.py` and `.lua` files load when capture restarts.

<pre>
[default]
# Every detection except one script
disableDetections=myorg-scanner.py
</pre>

Detections also come from rules files in [rulesFiles](settings#rulesFiles) with `detect:` blocks, from the
[Suricata plugin](settings#suricata), whose alerts are detections unless `suricataDetections=false`, from [Yara](#yara)
unless [yaraDetections](settings#yaraDetections)`=false`, and from [Featherprint](#featherprint).

With `--debug` capture logs each rule it loads, and at exit it logs how many detections it created, suppressed and dropped when any were dropped.

### Default detections
{: .subsection }

Arkime installs a few detections most networks want in `/opt/arkime/share/detections/arkime.rules.yml`, on by default and replaced on upgrade.
Turn one off, or lower its severity, in [detections.tuning.yml](#tuning-rules); `/opt/arkime/etc/detections.tuning.yml.sample` has a commented entry for each.
To turn them all off add `arkime.rules.yml` to [disableDetections](settings#disableDetections), and to change one copy the file into `etc/detections` and edit the copy.

Rule | Severity | What it finds
-----|----------|--------------
`arkime.cleartext-credentials` | high | A login sent unencrypted: HTTP basic auth, an LDAP simple bind with a password, or an FTP, telnet, POP3 or IMAP user, except anonymous FTP and NTLM
`arkime.smb1` | high | A client and server talking SMBv1, which EternalBlue and WannaCry spread over
`arkime.exposed-remote-access` | high | An internal host answering SMB, RDP, VNC, telnet or WinRM from an internet address
`arkime.smb-to-internet` | high | An internal host using SMB on the internet, which can leak its NTLM hash
`arkime.remote-execution` | high | A remote service or scheduled job created, or a registry hive saved, over DCE/RPC, like PsExec, atexec or secretsdump
`arkime.auth-coercion` | high | EFSRPC or DFS namespace calls that PetitPotam and DFSCoerce use to make a server authenticate to an attacker
`arkime.cobaltstrike-cert` | high | A TLS server sending the certificate a Cobalt Strike team server makes by default, by its subject or the hash of a widely copied one
`arkime.compromised-ca` | high | A certificate from, or signed by, one of the eight eMudhra intermediates whose private keys were recovered in October 2026
`arkime.remote-access-service` | medium | A remote access tool, like AnyDesk, ScreenConnect or TeamViewer, or a tunnel service, like ngrok or Cloudflare quick tunnels, looked up or connected to
{: .table .table-striped .table-sm .mb-4 }

Internal and internet come from the `$internal` [system shortcut](#volume-and-retention), your organization's own networks like HOME_NET, and private address space until an admin sets it. Set it to your networks, public ranges included, so internal hosts on public addresses aren't seen as the internet.
`arkime.exposed-remote-access` uses [protocols.confirmed](protocols#confirmed-protocols), so a scanner sending SMB or RDP to a port that never answers in that protocol, like a web server on 443, isn't counted.
Capture reads DCE/RPC over TCP and inside unencrypted SMB named pipes, so `arkime.remote-execution` and `arkime.auth-coercion` don't see SMB3 sessions that are encrypted.

### Featherprint
{: .subsection }

**(Since 7.0.0-rc3)** [Featherprint](featherprint), which tracks what is on your network, raises a detection for each device change it watches for, on the newest
session that shows the change, so they triage like everything else. The Featherprint page's Detections tab opens them.

A change only raises a detection when that IP's `alertOn*` flag is set in [[featherprint-subnet]](settings#featherprint-subnet), and it needs
[detectionsDb](settings#detectionsDb) on. Without it only [featherprintNotifier](settings#featherprintNotifier) hears about changes.

Rule | Severity | Raised when
-----|----------|------------
`featherprint.newIp` | info | An IP is seen for the first time
`featherprint.newMac` | info | An IP is on a MAC for the first time
`featherprint.changeMac` | medium | An IP moved to another MAC
`featherprint.changeIp` | low | A MAC moved to another IP
`featherprint.newName` | info | An IP has a name for the first time
`featherprint.changeName` | low | An IP's name changed
`featherprint.newService` | info | An IP offers a service it didn't before
`featherprint.changeDevice` | medium | An IP's device type changed
{: .table .table-bordered .table-striped }

### Where detections go
{: .subsection }

Each capture node sends its detections to the database, a local file, or both:

* **The database**, on by default with [detectionsDb](settings#detectionsDb). The records go to weekly `detections_v1-YYwWW` indices, or the detections table of a ClickHouse/Postgres cluster. This is what the Detections page and the forwarder read.
* **A local file** with [detectionsFile](settings#detectionsFile), one JSON object per line in Suricata eve or ECS form, for EveBox, Filebeat or a SIEM forwarder to pick up on each node.

Each has its own minimum severity, so you can for example keep only medium and high in the database and write everything to the file:

<pre>
[default]
detectionsDbMinSeverity=medium
detectionsFile=/opt/arkime/logs/detections.json
detectionsFileFormat=eve
detectionsFileRotateSeconds=86400
</pre>

To keep detections out of the database completely, set `detectionsDb=false`. The viewer then hides the Detections page by default.

Capture also sends through [esProxy](esproxy): esProxy lets a capture node create its own detection records and update only their counts, never their triage.

### What is saved
{: .subsection }

Each detection is one record in [ECS](https://www.elastic.co/guide/en/ecs/current/index.html) form, so the fields have the names most SIEMs expect.
A repeat of the same rule about the same thing in the same window only updates `seen`, the count and the last time.
The sessions it was raised on get a `detection` entry with the rule, the record id and the severity, searched as `detection.rule`, `detection.id`, `detection.severity` and `detection.cnt`, unless [detectionsSessionFields](settings#detectionsSessionFields) is false.
Sessions keep only the rule id, session tables, dashboards and charts show it as the rule's name from its detection records, with the id on hover, and a search or click still uses the id. Someone who can't see detections sees the ids.

<pre>
{
  "event": { "kind": "alert", "id": "23w45-r4ryy_oES8a9j2PZbsut2g", "severity": 2, "created": "2026-12-11T03:20:55.847Z" },
  "rule": { "id": "myorg.admin-login", "name": "Admin login from outside the VPN", "ruleset": "myorg",
            "category": "policy-violation", "reference": "https://wiki.example.com/admin-login" },
  "threat": { "framework": "MITRE ATT&CK", "technique": { "id": ["T1078"] } },
  "message": "Admin login to 10.0.0.80 from outside the VPN",
  "source": { "ip": "198.51.100.89" },
  "destination": { "ip": "10.0.0.80" },
  "observer": { "name": "sensor01", "product": "Arkime" },
  "arkime": { "scope": "pair", "severity": "medium", "node": "sensor01",
              "evidence": { "user": "admin", "uri": "/admin/login" } },
  "seen": { "first": 1700000000533, "last": 1700000000533, "count": 1 },
  "triage": { "status": "new" }
}
</pre>

`event.severity` is 1 high, 2 medium, 3 low or 4 info. In the eve form written by [detectionsFileFormat](settings#detectionsFileFormat)=eve
the same record is a Suricata `alert` line, with Arkime's own fields under `arkime`.

### Forwarding to one place
{: .subsection }

Instead of a file on every capture node, the primary viewer can forward the records from the database to one place,
the one viewer that also runs periodic queries and hunts. Every minute it sends the records that are new or whose count changed:

<pre>
[default]
detectionsForwardSyslog=tcp://siem.example.com:514
detectionsForwardMinSeverity=medium
detectionsForwardFormat=eve
</pre>

You can use any of [detectionsForwardFile](settings#detectionsForwardFile), [detectionsForwardSyslog](settings#detectionsForwardSyslog)
and [detectionsForwardWebhook](settings#detectionsForwardWebhook) together.
A record is sent again each time its count changes, so the receiver should dedup on `arkime.id` in eve or `event.id` in ECS.
[detectionsNotifier](settings#detectionsNotifier) sends a one line message to a notifier, once when a record is new, by default only for high severity.
The forwarder doesn't run on a multi viewer, run it on each cluster's own viewer.

The forwarder goes by the times capture wrote the records, and waits [detectionsForwardLag](settings#detectionsForwardLag) seconds, default 60, for the database to have them.
A record the database gets later than that, like one capture held during a database outage, isn't forwarded, so raise it if your database can be away longer.

### Turning the page off
{: .subsection }

If you don't send detections to the database, or your team triages them in a SOAR or SIEM, set [disableDetectionsUI](settings#disableDetectionsUI)=true in the viewer's config.
That hides the Detections page and the record details and links in session detail's Detections card, and turns off the detections APIs.
It is on by default when the viewer's config has `detectionsDb=false`. The `detection.*` session fields can still be searched.

### Tuning rules
{: .subsection }

A big ruleset usually has rules that are too noisy or too severe for your network.
Instead of editing the downloaded files, which a new copy would overwrite, list the changes in `/opt/arkime/etc/detections.tuning.yml` ([detectionsTuning](settings#detectionsTuning)).
The file doesn't have to exist, so a container can mount one later, and capture reloads it when it changes.

```yaml
disable:
  - ruleset: et-policy              # every rule in a ruleset
  - id: sigma.5f1c0a52-*            # ids can use * and ?
  - sigma-level: informational
enable:
  - id: et-policy.2013028           # back on, enable wins over disable
modify:
  - category: [scan, recon]         # a list matches any of its values
    set:
      severity: low
  - file: "*/myorg-*.sigma.yml"
    sigma-tags: attack.t1105        # all the keys of an entry must match
    set:
      severity: high
      suppress: 600
```

* **disable** turns off a rule's detection. A rule that only raises the detection isn't run at all, the other actions of a rules file rule, like setting fields, still happen.
* **enable** turns a disabled rule back on, so a whole ruleset can be disabled and a few of its rules enabled.
* **modify** changes the rule's `severity`, `suppress`, `category`, `scope`, `name`, `session` or `tag`. When several entries match a rule, the later ones win.

Entries match on `id`, `ruleset`, `file` (the path of the file that defined the rule), `name`, `category`, `severity` (the rule's own), and for Sigma rules `sigma-level`, `sigma-status` and `sigma-tags`.
Values are case insensitive and can use `*` and `?`, or start with `re:` to be a regular expression, `name: "re:^ET POLICY"`.

Capture logs how many rules were disabled, enabled again and modified, and warns about an entry that doesn't match any rule, usually a typo.
Disable and enable apply to each rule, so when rules in two files raise the same detection id, disabling one file's rules leaves the other's raising it.
A modify changes the detection itself, and when its id comes from more than one file the last file loaded is the one `file:` matches; capture warns about such ids.
Suricata rules are only known once they raise an alert, so an entry for one is warned about until then.
A record whose severity was changed keeps the rule's own in `arkime.severity_original` and shows it on the Detections page.
A mistake in the file stops capture at startup; when the file changes while running, capture logs the error and keeps the tuning it had.

### Volume and retention
{: .subsection }

* [detectionsMaxPerSecond](settings#detectionsMaxPerSecond) caps the new records each capture node creates a second, default 500, repeats don't count. Less severe detections only get part of it, so they can't crowd out high ones. A dropped record's sessions still get its rule and severity, without a record id. Reading pcap files has no limit.
* [detectionsMaxGroups](settings#detectionsMaxGroups) caps the dedup groups capture keeps in memory. When it's full, the groups whose windows end soonest are written out early.
* `db.pl expire` deletes detections older than `--detections` weeks, default 13.

All the settings are in [Detection Settings](settings#detections) and [Detection Viewer Settings](settings#detections-viewer).

Detections that use `$internal` or other ip shortcuts only use **system** shortcuts.
Only an admin can check System on a shortcut, on the shortcuts settings page or with `db.pl set-shortcut --system`.
Dashboards use them the same way, so a user can't change what capture or a dashboard sees by making a shortcut with the name first.
Capture reads the system ip shortcuts it uses when it starts and checks every 5 minutes for one that changed, so an edit is picked up without a restart.
It reads them from the cluster database, OpenSearch/Elasticsearch or Postgres; the viewer copies the system shortcuts there when the users are elsewhere.
`$internal` is private address space until an admin sets it, and a shortcut that doesn't exist or isn't an ip shortcut matches nothing.
Rules files use them on ip fields, `ip.dst == $internal`, scripts with `Arkime.nets("$internal")` or `arkime.nets("$internal")`, and Sigma rules with the `expand` modifier, `dst_ip|expand: '%internal%'`.

## For creators
{: .subsection-header }

A detection is a rules file, a Python or Lua script, or a C detection. Whichever you write, it is installed by copying the file into
`/opt/arkime/etc/detections`, part of [detectionsDir](settings#detectionsDir), and turned off by deleting it or listing it in [disableDetections](settings#disableDetections).
Give your rules ids that start with your own prefix, like `myorg.`, so they don't collide with anyone else's.

### Rules
{: .subsection }

Every detection belongs to a rule, defined once at startup. A rule has:

Option | Default | What it is
-------|---------|-----------
id | required | Letters, digits and `. _ - :`, like `myorg.dns-tunnel`. The part before the first `.` is the default ruleset.
name | the id | The name analysts see
severity | low | `high`, `medium`, `low` or `info`
scope | session | What the detection is about, which decides how repeats are folded, see below
suppress | 3600 | Seconds a window lasts for the src, dst, pair and global scopes. Repeats in the same window only add to the count. 0 saves every one.
category | | A category like `web-application-attack` or `policy-violation`
ruleset | before the first `.` | Groups rules on the page
reference | | A url about the rule
cve | | CVE ids, a list or comma separated
mitre | | MITRE ATT&CK technique ids, a list or comma separated
sid, rev | hashed, 1 | The Suricata signature id and revision used in eve output, a stable sid above 4000000000 is made from the id when not set
session | true | false to not add the `detection.*` fields to the session
tag | | A tag to also add to the session
{: .table .table-striped .table-sm .mb-4 }

### Scope and dedup
{: .subsection }

A detection about a scanner hitting 10,000 servers shouldn't be 10,000 records. The scope says what a detection is about,
and capture makes one record for each rule, scope key and identifier, adding repeats to its count:

Scope | One record for each | Good for
------|---------------------|---------
session | session | Something about one connection, like a malformed reply
src | source ip, each suppress window | A client doing something bad, like scanning
dst | destination ip, each suppress window | A server being attacked or misbehaving
pair | source and destination, each suppress window | One client attacking one server
global | suppress window | Something about the whole network
{: .table .table-striped .table-sm .mb-4 }

The identifier, an optional string given when raising, splits a scope further, for example the file name being asked for,
so that each different name is its own record.

### In a rules file
{: .subsection }

Add a `detect:` block to a [rule](rulesformat). The rule's `fields:` decide when it matches, `detect:` takes the options above plus `id` and a fixed `message`.
A rule can have `detect:`, `ops:` or both. Save it as `myorg.rules.yml` in `etc/detections`, it needs no code and is reloaded when you change it.
A rule with a bad `detect:` option stops capture at startup; on a reload the error is logged and the rule's other actions still run, but it raises nothing until the option is fixed.

<pre>
version: 1
rules:
  - name: "Telnet"
    when: "beforeFinalSave"
    fields:
      protocols:
        - telnet
    detect:
      id: myorg.telnet
      severity: medium
      category: policy-violation
      scope: pair
      suppress: 86400
      message: "A telnet session"
</pre>

### Sigma rules
{: .subsection #sigma-rules }

Capture also loads [Sigma](https://sigmahq.io) rules, the YAML format many SOCs already write detections in.
Save them as `myorg.sigma.yml` in `etc/detections`, a file can hold several rules separated by `---`.
Each rule for network traffic becomes a rule with a `detect:` block that is checked when the session is saved; Sigma rules for endpoint logs are skipped.
A rule only checks sessions of its log source's protocol, so a `category: proxy` rule only checks HTTP sessions and a `service: rdp` rule only RDP sessions; `firewall` and Zeek `conn` rules check every session.

<pre>
title: Curl web request
id: 5f1c0a52-7d0b-4b2e-9c39-1d6a0f0b1a01
description: A web request made with curl
tags:
    - attack.t1105
logsource:
    product: zeek
    service: http
detection:
    selection:
        user_agent|startswith: 'curl/'
    filter:
        host|endswith: '.example.com'
    condition: selection and not filter
level: medium
</pre>

Sigma | Detection
------|----------
`title` | name
`id` | rule id `sigma.<id>`, or `sigma.<title>` without one
`level` | severity, `critical` is high and `informational` is info
`description` | message
`tags` | `attack.t1105` style tags are MITRE techniques, `cve.2021-44228` style tags are CVEs
`references` | the first one is the reference
{: .table .table-striped .table-sm .mb-4 }

**Log sources**
{: .mb-0 }

Log source | Sigma fields
-----------|-------------
any of these | `src_ip`, `dst_ip`, `src_port`, `dst_port`
`product: zeek`, every service | `id.orig_h`, `id.resp_h`, `id.orig_p`, `id.resp_p`
`product: zeek`, `service: conn` | `orig_bytes`, `resp_bytes`, `orig_pkts`, `resp_pkts`
`product: zeek`, `service: dns` | `query`, `qtype_name`, `qclass_name`, `rcode_name`
`product: zeek`, `service: http` | `host`, `uri`, `method`, `user_agent`, `status_code`, `referrer`, `username`, `request_body_len`, `response_body_len`, `orig_mime_types`, `resp_mime_types`
`product: zeek`, `service: ssl` | `server_name`, `cipher`, `ja3`, `ja3s`, `ja4`, `next_protocol`
`product: zeek`, `service: x509` | `san.dns`, `certificate.serial`, `certificate.key_length`
`product: zeek`, `service: kerberos` | `client`, `service`, `cipher`
`product: zeek`, `service: smb_files` or `smb_mapping` | `name`, `path`
`product: zeek`, `service: dce_rpc` | `endpoint`
`product: zeek`, `service: ftp` | `command`, `arg`, `reply_code`, `reply_msg`
`product: zeek`, `service: smtp` | `mailfrom`, `rcptto`, `subject`, `helo`, `user_agent`
`product: zeek`, `service: ssh` | `client`, `server`, `hassh`, `hasshServer`, `cipher_alg`, `mac_alg`, `kex_alg`, `host_key_alg`
`product: zeek`, `service: rdp` | `client_name`, `keyboard_layout`
`category: dns` | `query`, `record_type`
`category: proxy` | `c-uri`, `c-uri-query`, `c-uri-stem`, `cs-uri`, `cs-uri-query`, `cs-uri-stem`, `c-useragent`, `cs-host`, `r-dns`, `cs-method`, `sc-status`, `cs-referrer`, `c-ip`
`category: webserver` | `cs-uri`, `cs-uri-query`, `cs-uri-stem`, `cs-method`, `sc-status`, `cs-user-agent`, `cs-referer`, `cs-host`, `c-ip`
`category: firewall` | only the ones every log source has
{: .table .table-striped .table-sm .mb-4 }

The referer fields need `referer` in [headers-http-request](settings#headers-http-request), as the sample config has.
`certificate.serial` matches with or without leading zeros.
`c-uri-query` and `cs-uri-query` are matched against the whole `http.uri`, which also has the host and path, so `contains` works for them but `startswith` doesn't.
Map more fields in [sigma-fields](settings#sigma-fields).

**Matching**
{: .mb-0 }

* Conditions can use `and`, `or`, `not`, parentheses, `1 of`, `all of` and `them`.
* Values match without case like Sigma, with `*` and `?` wildcards.
* The `contains`, `startswith`, `endswith`, `all`, `re` (with `i`, `m` and `s`), `cidr`, `exists`, `cased`, `base64`, `base64offset`, `lt`, `lte`, `gt` and `gte` modifiers work, a `re` matches anywhere in the value like Sigma.
* `expand` on an ip field makes a `%name%` placeholder the system ip shortcut `$name`, `dst_ip|expand: '%internal%'`.
* `null` matches a field that isn't set.

A rule capture can't convert is skipped: one with an aggregation such as `count()`, a correlation or filter rule, keyword searches, a field with no Arkime field, or another modifier.
Capture logs how many it skipped, `--debug` logs why for each one and the expression each loaded rule became.
Only rules that look at network traffic are useful here, most of the public Sigma rules are for endpoint logs; check the license of rules you copy, the [SigmaHQ](https://github.com/SigmaHQ/sigma) ones use the Detection Rule License.

### Yara
{: .subsection }

**(Since 7.0.0-rc3)** Yara is the one place capture matches payload bytes rather than parsed fields. Point [yara](settings#yara) at a rules file
and every rule in it becomes a detection rule, with no extra wiring. Building capture needs Yara 4.0 or later.

The rule's id is `yara.<rule name>`, or `yara.<namespace>.<rule name>` when it isn't in the default namespace. Everything else comes from the
rule's `meta`, so a rule written for any other Yara tool already carries most of it:

meta | Becomes
-----|--------
`description` | The detection's name, the rule's own name when there is none
`severity` | `high`, `medium`, `low` or `info`
`score` | Used when there is no usable `severity`: 80+ high, 60+ medium, under 40 info, otherwise low
`category` | The category, the rule's first tag when there is none
`reference`, `cve`, `mitre` | Carried onto the detection
`sid`, `rev` | Carried onto the detection

The matched strings are the evidence, each one's first match, up to ten. Private rules are skipped, since they never match on their own.

```
rule Cobalt_Strike_Beacon {
  meta:
    description = "Cobalt Strike beacon config"
    severity    = "high"
    category    = "malware"
    mitre       = "T1071.001"
  strings:
    $a = { 00 01 00 01 00 02 }
  condition:
    $a
}
```

Set [yaraDetections](settings#yaraDetections)`=false` to keep Yara tagging sessions the way it always has without raising anything.

### In Python
{: .subsection }

Define the rule with `arkime.detection` at load time, then raise it with `arkime_session.detect` from an [event](python) or callback.
The evidence is a dict of strings, numbers, booleans or lists. Counters let a script count across sessions, for example distinct names per client. A counter counts what was added in the last window seconds of packet time, sliding a tenth of the window at a time.
Save it as `myorg_dnsscan.py` in `etc/detections`; Python has to be on with `disablePython=false`.

<pre>
import arkime
import arkime_session

SCAN = arkime.detection("myorg.dns-scan", name="Many different DNS names from one client",
                        severity="medium", scope="src", suppress=600, mitre="T1595")
NAMES = arkime.counter("myorg.dns-names", 600)


@arkime.on("dns.query")
def query(session, query_host, query_type):
    n = arkime_session.count_unique(session, NAMES, arkime_session.get(session, "ip.src"), query_host)
    if n == 1000:
        arkime_session.detect(session, SCAN, "1000 different DNS names in 10 minutes",
                              {"last": query_host, "type": query_type, "names": n})
</pre>

`detect` returns False when the record was dropped, for example over [detectionsMaxPerSecond](settings#detectionsMaxPerSecond).

### In Lua
{: .subsection }

The same in [Lua](lua) with `Arkime.detection_define`, `Arkime.counter` and `session:detect`.
Save it as `myorg_dnsscan.lua` in `etc/detections`; capture needs `lua.so` in `plugins`.

<pre>
local scan = Arkime.detection_define("myorg.dns-scan", {name = "Many different DNS names from one client",
    severity = "medium", scope = "src", suppress = 600, mitre = "T1595"})
local names = Arkime.counter("myorg.dns-names", 600)

Arkime.on("dns.query", function(session, query_host, query_type)
    local n = session:count_unique(names, session:get("ip.src"), query_host)
    if n == 1000 then
        session:detect(scan, "1000 different DNS names in 10 minutes", {last = query_host, type = query_type, names = n})
    end
end)
</pre>

### In C
{: .subsection }

A C detection is a shared library with an `arkime_detection_init`, copy the `.so` into `/opt/arkime/etc/detections`.
`arkime_detection_define` takes the same options as a `"key:value;key:value"` string, the evidence is built with the
`arkime_detection_evidence_*` functions, and the event's arguments are looked up by name once at startup.

<pre>
#include "arkime.h"

LOCAL int scanRule;
LOCAL int namesCounter;

LOCAL const char *queryArgNames[] = {"query_host"};
LOCAL int         queryArgs[1];

LOCAL void dnsscan_query(ArkimeSession_t *session, int UNUSED(event), const ArkimeEventArg_t *args, int UNUSED(nargs), void UNUSED(*uw))
{
    const ArkimeEventArg_t *host = &args[queryArgs[0]];

    // Count the different names each client asks for in the window
    const uint32_t n = arkime_counter_add_unique(namesCounter, session, (const char *)&session->addr1, sizeof(session->addr1),
                                                 host->str, host->len);
    if (n != 1000)
        return;

    ArkimeDetectionEvidence_t ev;
    arkime_detection_evidence_init(&ev);
    arkime_detection_evidence_str(&ev, "last", host->str, host->len);
    arkime_detection_evidence_int(&ev, "names", n);
    arkime_detection_add(session, scanRule, "1000 different DNS names in 10 minutes", -1, &ev, NULL, 0);
}

void arkime_detection_init()
{
    scanRule = arkime_detection_define("myorg.dns-scan",
                                       "name:Many different DNS names from one client;severity:medium;scope:src;suppress:600;mitre:T1595");
    namesCounter = arkime_counter_define("myorg.dns-names", 600, 0);
    arkime_event_subscribe_args("dns.query", 0, NULL, NULL, 1, queryArgNames, queryArgs, dnsscan_query, NULL);
}
</pre>

Event string arguments point into the parser's data and aren't NUL terminated, use their `len`, and copy anything you keep past the call.
A pack runs on the packet threads, so anything it shares between sessions needs a lock; the counters already have one.

### Events
{: .subsection }

Scripts get what they look at from events the parsers fire. The function gets the session and then the event's arguments
in the order below, and can leave off the ones after the last it uses; new arguments are only added at the end.
Filters use the names. Arguments that hold a session field's value are named after it,
the field without the protocol and with `_` for `.`, so `uri_path` is `http.uri.path`.

Event | Arguments
------|----------
http.request | method, target, uri_path, host_http, version, num
http.request.header | name, value
http.request.part_header | name, value, part
http.request.done | bodylen_src, num
http.response | statuscode, version, num
http.response.header | name, value
http.response.part_header | name, value, part
http.response.done | statuscode, bodylen_dst, num
dns.query | query_host, query_type, query_class, opcode
dns.answer | answer_name, answer_type, value, answer_ttl
dns.response | query_host, query_type, status, answers
tls.client_hello | host_http, ja4
tls.server_hello | version, cipher
tls.certificate | subject_cn, issuer_cn, notbefore, notafter, self_signed, ca, hash
session.new |
session.established |
session.close | state, databytes_src, databytes_dst, length
tcp.syn | synack, window, options, ip_options
{: .table .table-striped .table-sm .mb-4 }

The http events fire the same way for HTTP/1 and HTTP/2, like Suricata's http keywords, so one script sees both.
HTTP/2 is only seen in cleartext (h2c) or when decrypted before capture. Its version is `2`, `:authority` comes as a `host` request header,
and the `part_header` events are only fired for HTTP/1.
`session.close` fires just before the session is saved, the last chance to raise a detection on it.
The [Python](python) and [Lua](lua) pages have the details.

### Tips
{: .subsection }

* Pick the scope for what an analyst would want one record of. Too narrow floods the page, too wide hides different attacks in one count.
* Put what the analyst needs to decide in the evidence, like the request, the answer and the counts, so they don't have to open the session.
* Use `info` for things that are only worth a look with something else, they can be kept out of the database with [detectionsDbMinSeverity](settings#detectionsDbMinSeverity).
* Give a rule a `reference` url explaining it, the page links to it.

</div>
