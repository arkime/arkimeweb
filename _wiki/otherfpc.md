---
title: Other FPC Systems
description: "How Arkime compares to other full packet capture and network security monitoring systems."
layout: wiki
permalink: "/otherfpc"
---

<div class="full-height-and-width-container with-footer p-3" markdown="1">

# Other FPC Systems
{: .section-header.mt-1.mb-3 }

#### Here are some other full packet capture systems that might be useful to compare against Arkime

**Basic Indexing** means you can find packets by time, IP and port without scanning every PCAP file.
**Protocol Indexing** means you can also search on application data, such as hostnames, URLs or certificates.
Several of these are platforms or appliances that do much more than packet capture; this table only compares their packet capture.
[Wireshark](https://www.wireshark.org) and other packet analyzers aren't included since they aren't meant for continuous, large scale capture, but they are still awesome!
Links were last checked in December 2026, please [let us know](https://github.com/arkime/arkimeweb/issues) about any that have changed.

Name | <span title="Open source license, or commercial">License</span> | <span title="Find packets by time, IP and port without scanning every PCAP file">Basic Indexing</span> | <span title="Also search on application data, such as hostnames, URLs or certificates">Protocol Indexing</span> | <span title="Has its own UI to search for and download packets">UI</span> | Notes
-----|---------|----------------|-------------------|----|------
[Allegro Network Multimeter](https://allegro-packets.com/en/) | commercial | ? | ? | yes | Portable or rack appliances that record to an SSD ring buffer; extract PCAP by time and filter from the browser
[Apache Metron](https://attic.apache.org/projects/metron.html) | Apache-2.0 | ? | no | yes | Hadoop based, PCAP stored in HDFS and queried by 5-tuple and time; retired to the Apache Attic in 2020
[Arista DMF Recorder Node](https://www.arista.com/en/ug-dmf/dmf-dmf-recorder-node) | commercial | yes | ? | yes | Part of DANZ Monitoring Fabric, queries use Stenographer syntax
[Broadcom Security Analytics](https://www.broadcom.com/products/cybersecurity/network/forensics-security-analytics) | commercial | yes | yes | yes | Formerly Blue Coat Solera, appliance or virtual
[CapAnalysis](https://github.com/xplico/CapAnalysis) | GPL-2.0 | yes | no | yes | Web UI that indexes uploaded PCAP flows into PostgreSQL, no capture of its own; last change in 2018
[Colasoft nChronos](https://www.colasoft.com/nchronos/) | commercial | yes | ? | yes | Appliances for back-in-time analysis of recorded traffic
[Corelight Smart PCAP](https://corelight.com/platform/smart-pcap) | commercial | yes | yes | yes | Keeps packets for selected connections and links them to Zeek logs
[Corvil Network Capture](https://www.pico.net/products/corvil-analytics/network-capture/) | commercial | yes | yes | yes | Part of Pico's Corvil Analytics, aimed at trading networks, hardware time-stamping
[cPacket cStor](https://www.cpacket.com/products/packet-capture) | commercial | yes | ? | yes | Appliance or cloud (cStor-V), searched through cClear
[daemonlogger](https://github.com/Cisco-Talos/Daemonlogger) | GPL-2.0 | no | no | no | Ring buffer packet logger from Sourcefire; the repository is archived, last change in 2021
[dpdkcap](https://github.com/dpdkcap/dpdkcap) | BSD | no | no | no | DPDK capture to disk across cores; last change in 2023
[dumpcap](https://www.wireshark.org/docs/man-pages/dumpcap.html) | GPL-2.0 | no | no | no | Ring buffer capture that ships with Wireshark
[EndaceProbe](https://www.endace.com/endaceprobe) | commercial | yes | ? | yes | Appliances, also cloud and virtual, hardware time-stamping
[ExtraHop RevealX](https://www.extrahop.com/solutions/forensics) | commercial | yes | yes | yes |
[FMADIO](https://www.fmad.io/products) | commercial | yes | no | yes | Appliances, hardware time-stamping
[Gravwell](https://docs.gravwell.io/ingesters/pcap.html) | commercial | ? | ? | yes | Data lake whose packet ingester stores raw packets for search and PCAP download, has a free Community Edition
[Kubeshark](https://kubeshark.com/) | BUSL-1.1 | ? | yes | yes | Kubernetes only; eBPF capture including decrypted TLS, PCAP export by time, workload and IP; the CLI is Apache-2.0, the capture components are BSL 1.1
[LiveAction LiveWire](https://www.liveaction.com/products/livewire/) | commercial | yes | ? | yes | Formerly Savvius, searched with Omnipeek; LiveAction is now part of BlueCat
[Malcolm](https://github.com/cisagov/Malcolm) | Apache-2.0 | yes | yes | yes | Bundles Arkime with Zeek, Suricata and OpenSearch Dashboards. netsniff-ng (the default) or tcpdump writes the PCAP and Arkime indexes it offline; Arkime captures live itself under the Hedgehog profile, a remote OpenSearch or Elasticsearch, or Kubernetes
[n2disk](https://www.ntop.org/products/traffic-recording/n2disk/) | commercial | yes | no | yes | Indexes on time, IP and port for extraction; search and extraction through ntopng
[NETSCOUT Omnis CyberStream](https://www.netscout.com/product/omnis-cyberstream) | commercial | yes | yes | yes | Also sold as InfiniStreamNG, searched in nGeniusONE or Omnis Cyber Intelligence
[netsniff-ng](https://github.com/netsniff-ng/netsniff-ng) | GPL-2.0 | no | no | no |
[NetWitness Network](https://www.netwitness.com/modules/network-detection-and-response-ndr/) | commercial | yes | yes | yes |
[NIKSUN NetDetectorLive](https://www.niksun.com/netdetectorlive.html) | commercial | yes | yes | yes |
[Observer GigaStor](https://www.viavisolutions.com/en-us/enterprise/products/observer-gigastor) | commercial | yes | ? | yes |
[OpenFPC](https://github.com/leonward/OpenFPC) | GPL-2.0 | no | no | ? | daemonlogger ring buffer plus a cxtracker session database, extracts by 5-tuple and time; last change in 2015
[PcapDB](https://github.com/dirtbags/pcapdb) | BSD | yes | no | yes | Not updated since 2019, the README calls it archival only and warns of vulnerabilities in its dependencies
[Profitap IOTA](https://www.profitap.com/iota/) | commercial | yes | ? | yes | Portable or rack probes with dashboards over the captured traffic
[Riverbed AppResponse](https://www.riverbed.com/products/appresponse/) | commercial | yes | ? | yes |
[RockNSM](https://rocknsm.io/) | Apache-2.0 | yes | yes | yes | Stenographer, Zeek and Suricata with Elastic, Docket pulls PCAP from Stenographer; last change in 2023
[Security Onion](https://securityonionsolutions.com/software/) | Elastic-2.0 | no | yes | yes | Suricata writes the PCAP (Stenographer was removed in 3.0) and retrieval scans the files in the time range; Zeek and Suricata logs are searchable
[Sguil](https://github.com/bammv/sguil) | GPL-3.0 | no | no | yes | NSM console with a session database that pulls the PCAP for an alert or session from the sensor; last change in 2020
[SolarCapture](https://github.com/Xilinx-CNS/solarcapture) | MIT | no | no | no | Needs AMD Solarflare NICs, hardware time-stamping
[Stamus Community](https://www.stamus-networks.com/stamus-community/) | GPL-3.0 | ? | yes | yes | Successor to SELKS, Suricata keeps a rolling PCAP of 20 10 MB files per thread; can also run Arkime's viewer, off by default
[Stenographer](https://github.com/google/stenographer) | Apache-2.0 | yes | no | no | Archived in November 2022, the last code change was in 2020
[Suricata](https://suricata.io) | GPL-2.0 | no | no | no | Its pcap-log writes every packet, or only flows with an alert or a tagged rule; no index or search of its own
[tcpdump](https://www.tcpdump.org) | BSD | no | no | no |
[Teleseer](https://www.cyberspatial.com/) | commercial | yes | ? | yes | Visual network and asset mapping, analyzes PCAP and Zeek logs in the browser or captures continuously with a sensor, has a free tier
[Time Machine](https://github.com/zeek/time-machine) | BSD | yes | no | no | Bro-era recorder that keeps and indexes the first bytes of each connection; last code change in 2020
[Trellix Network Forensics](https://www.trellix.com/products/network-forensics/) | commercial | yes | ? | yes | Formerly FireEye PX
[Zeek](https://zeek.org) | BSD | no | no | no | `-w` writes a trace file, but drops some traffic unless `record_all_packets` is redefined to true, which cluster workers already do; no index or search of its own
[Zui](https://zui.brimdata.io/) | BSD | yes | yes | yes | Desktop app that loads PCAP files, runs Zeek and Suricata on them and opens a flow's packets in Wireshark with Brimcap; no live capture, last release in 2024
{: #fpcTable .table .table-striped .table-sm .table-sortable .mb-4 }

</div>
