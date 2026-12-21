---
title: ES Proxy
description: "esProxy sits between your Arkime sensors and OpenSearch/Elasticsearch so a compromised capture node cannot read or change data it shouldn't."
layout: wiki
permalink: "/esproxy"
copyLink: True
tocClosed: True
---

- TOC
{:toc}
{: .left-nav .d-none .d-sm-block .with-footer .wiki-toc }

<div class="collapse-btn d-none d-sm-block"
  onclick="toggleToc()">
  <span class="fa fa-angle-double-left">
  </span>
</div>

<div class="full-height-container with-footer p-3" markdown="1">

# ES Proxy
{: .section-header.mt-1 }

The ES Proxy is a security oriented proxy that remote capture/viewer nodes can use instead of a real OpenSearch/Elasticsearch cluster to limit APIs used.
The proxy checks the node name, password (optionally), and source IP for every request that is made.
The proxy only allows API calls that a remote capture/viewer node would need to make.

An ES Proxy should be used in cases where capture/viewer nodes live on machines that are outside your control or can be accessed by many people.
The ES Proxy ensures that anyone who can access a machine can only access data for that machine.
ES by itself does NOT have this fine grain API access controls.

The ES Proxy also has a secondary feature where it can send traffic to a secondary OpenSearch/Elasticsearch cluster. This is useful when migrating to a new cluster.

<div class="alert alert-info">
<strong>Note:</strong> You MUST be using central viewers that the operators use, and those central viewers MUST NOT talk to the ES Proxy.
</div>

### Example
{: .subsection }

Let's say you have a node in Toronto and a node in Singapore, and a bad actor gets access to the Toronto machine.
If there is no ES Proxy set up, the bad actor could make API calls from the Toronto machine to return Singapore sessions.
But if the Toronto machine can only talk to an ES Proxy, they would not be able to do ANY session searches or ANY actions that only a central viewer should do.
The bad actor would only be able to access data about Toronto sessions, NOT Singapore sessions.

In the following configuration example we will use the node names `toronto01` and `singapore01`.

There are 2 required sections in the esproxy.ini file, `[default]` and `[esproxy-sensors]`:

#### [default] section
{: .subsection}

{% assign section = site.data.settings.esproxy %}
{% include settings_md %}

<pre>
[default]
# The OpenSearch/Elasticsearch server to proxy requests for.
# Make sure the capture/viewer nodes can NOT access OpenSearch/Elasticsearch directly.
elasticsearch=https://the.real.es.server:9999
# What port we listen to for connections from the capture/viewer nodes
esProxyPort=9999
# If set, our cert and key, setting these enables https for the proxy
#certFile=/path/tls.cert.pem
#keyFile=/path/tls.key.pem
</pre>

### [esproxy-sensors] section
{: .subsection}

The [esproxy-sensors] section has a line for each sensor, with a list of semicolon separated parameters.
The key for the line should be the nodename of the sensor, and it will be the username used in `config.ini` for the remote capture/viewer OpenSearch/Elasticsearch configuration.

<pre>
[esproxy-sensors]
THE_NODE=pass:THE_PASSWORD;ip:THE_IP
toronto01=pass:torontorules;ip:10.10.10.10
singapore01=ip:10.11.11.11
newyork01=pass:nyrules;ip:10.12.12.12;host:ny01.example.com
</pre>

In the Toronto `config.ini` you would use <code>elasticsearch=http://toronto01:torontorules@the.esproxyhost:9999</code>.
In the Singapore `config.ini` you would use <code>elasticsearch=http://singapore01:@the.esproxyhost:9999</code> (notice it does not have a password).
For both of these the source IP address would be checked, so that another machine couldn't pretend it was toronto01 even if it had the user/password.

Since 6.9.0 a sensor can also set `host`, the hostname capture reports for that node, which is the output of `hostname` unless capture is run with `--host`.
Viewers use that hostname to decide which nodes are on their machine, so when it is set ES Proxy won't let the sensor report any other hostname.
If several sensors run on the same machine, set the same `host` on all of them, otherwise the viewer on that machine can't expire their pcap files.

Since 6.9.0 capture can add new fields through ES Proxy, but it can only change the category, friendlyName, help and aliases of an existing field.
To change anything else, such as the transform of a custom field, use db.pl or OpenSearch/Elasticsearch directly.
<div class="alert alert-info">
Note: this user/pass is NOT your OpenSearch/Elasticsearch user pass, this is from capture/viewer to esproxy.
The user MUST be the nodename of the capture/viewer process since it will be used to limit data.
There should be a unique line for each remote capture/viewer machine.
ES Proxy to OpenSearch/Elasticsearch will use the <code>elasticsearch</code> setting in the <code>[default]</code> section, which may or may not include the real OpenSearch/Elasticsearch user/pass.
</div>

### [tee] section
{: .subsection}

Since 3.4.0 the ES Proxy allows you to send a copy of all OpenSearch/Elasticsearch calls to a second cluster.
This is extremely useful when you are trying to bring up a new cluster and want to write to 2 OpenSearch/Elasticsearch clusters but still read from the old cluster.
The tee section supports the following settings:
<a href="settings#elasticsearch">elasticsearch</a>
<a href="settings#elasticsearchAPIKey">elasticsearchAPIKey</a>
<a href="settings#elasticsearchBasicAuth">elasticsearchBasicAuth</a>
and all the <code>esProxySigV4*</code> settings (since 6.1.0).
So for example with the following configuration, any incoming requests, like a bulk insert or update, will be sent to both the old cluster and the new cluster, however the results from the new cluster will be ignored.
Only the results from the old cluster will be sent back to viewer.
<pre>
[default]
elasticsearch=http://oldes:9200
[tee]
elasticsearch=http://newes:9200
</pre>

Since 7.0.0 the tee section can also set <code>sessionsDbUrl</code> to copy the sessions the sensors send into a ClickHouse,
<a href="arkstore">arkstore</a> (since 7.0.0-rc4) or <a href="settings#dbPlugins">dbPlugins</a> sessions database, the same way capture writes them there.
This lets you fill a new sessions database from existing sensors while viewers keep reading OpenSearch/Elasticsearch, which is how you
<a href="arkstore#moving-without-a-gap">move to one</a> without a gap.
Create the ClickHouse table first with <code>/opt/arkime/db/ch.pl &lt;url&gt; init</code>; an arkstore directory is created for you.
Since 7.0.0-rc4 it can name more than one, separated by <code>;</code> &mdash; a comma still means several nodes of one database &mdash; so the same
sessions can fill two databases at once, which is how you try one without giving up the other:
<pre>
[tee]
sessionsDbUrl=arkstore:///opt/arkime/arkstore;clickhouse://ch.example.com:8123
</pre>
Each gets its own queue, so one that is slow or down doesn't hold the others up, and each is named in the log lines without its password.
A session that arrives without an <code>_id</code> is given one, the same one in every database. If a database can't be opened, esProxy
says which and stops at startup rather than teeing to some of them; one that fails later is logged and the rest carry on.
The tee section also takes <code>prefix</code> (defaults to the main prefix), <code>maxBatchBytes</code> (defaults to 4MB) and the database's own settings, like <a href="settings#clickhouseDatabase">clickhouseDatabase</a> or <a href="settings#clickhouseUser">clickhouseUser</a>, or the <a href="settings#arkstore">arkstore capture settings</a>, so give esProxy the memory <code>arkstoreMergeRows</code> needs.
Hunt updates from sensor viewers are copied too.
<pre>
[default]
elasticsearch=http://es:9200
[tee]
sessionsDbUrl=clickhouse://arkime:password@ch.example.com:8123
</pre>

</div>
