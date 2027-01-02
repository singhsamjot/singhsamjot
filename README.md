I'm a senior full-stack software engineer with seven years' experience. I build distributed systems, cloud infrastructure and AI-powered applications in Scala, Java, Python, TypeScript and React. I also work with Spring Boot, Angular, PostgreSQL, AWS, Docker and Kubernetes.

My open-source projects look at what happens when a system gets more demand than it can serve, and when a replica has not yet caught up with a write: which failures outlast their cause, who gets the capacity that is left, and whether a session can read its own write.

### loadwake: why systems stay down after the fault is fixed

<a href="https://singhsamjot.github.io/loadwake/"><picture><source media="(prefers-color-scheme: dark)" srcset="chart/unbudgeted-dark.svg"><img src="chart/unbudgeted-light.svg" alt="Unbudgeted retries: request success falls from 100% to 0% during a 12 second fault and is still 0% when the run ends 63 seconds later. Peak amplification 4.0 times."></picture></a>
<a href="https://singhsamjot.github.io/loadwake/"><picture><source media="(prefers-color-scheme: dark)" srcset="chart/budgeted-dark.svg"><img src="chart/budgeted-light.svg" alt="Retry budgets and deadlines: request success falls during the same fault and is back to 100% within 5.3 seconds of it ending. Peak amplification 1.7 times."></picture></a>

Two versions of one checkout system, with the same services, worker counts, traffic and 12-second fault. The lines show the share of requests that succeed. Only the policies for retries, timeouts, queues, deadlines and circuit breaking differ. Across 100 seeds, the [first design](https://github.com/singhsamjot/loadwake/blob/v0.4.0/examples/checkout.yaml) never recovered within the 90-second run, and the [second](https://github.com/singhsamjot/loadwake/blob/v0.4.0/examples/checkout-hardened.yaml) recovered every time.

[**loadwake**](https://github.com/singhsamjot/loadwake) is a TypeScript CLI and browser simulator that finds these failures in a service call graph and searches for the least invasive fix. It can build a first model from [OpenTelemetry traces](https://github.com/singhsamjot/loadwake/blob/v0.4.0/docs/importing-traces.md), marking each value as measured, inferred or assumed.

- **Fair comparisons.** Arrivals have [their own random stream](https://github.com/singhsamjot/loadwake/blob/v0.4.0/src/core/simulate.ts#L150-L152), so two policies run with the same seed face identical traffic.
- **Honest amplification.** Attempts are measured against the traffic expected with no retries anywhere in the graph, so a draining queue [isn't mistaken for a retry storm](https://github.com/singhsamjot/loadwake/blob/v0.4.0/docs/architecture.md#metrics).

[Live demo](https://singhsamjot.github.io/loadwake/) · [Architecture and model limits](https://github.com/singhsamjot/loadwake/blob/main/docs/architecture.md)

### fairweir: one LLM rate limit, shared fairly

A batch job and a chat product share one provider quota. In the simulator's default scenario:

| Chat requests go | Answered | 95% of those waited under |
| --- | --- | --- |
| Straight to the provider | 5 of 33 | 1.2 s |
| Through one shared queue | 33 of 33 | 26.6 s |
| Through fairweir | 33 of 33 | 2.4 s |

[**fairweir**](https://github.com/singhsamjot/fairweir) is a small OpenAI-compatible gateway in Scala 3 that shares a quota between teams by weight, using fair queueing over tokens. Similar gateways exist, and the README [compares them](https://github.com/singhsamjot/fairweir#alternatives). This one aims for a scheduler small enough to check.

[fairweir v0.3.0](https://github.com/singhsamjot/fairweir/releases/tag/v0.3.0) lets a waiting standby take the fence after the active board stops. This is not high availability. Joining copies still refuse while no board is reachable. [Issue 1](https://github.com/singhsamjot/fairweir/issues/1) stays open.

- **No clock in the scheduler.** It is [an immutable value](https://github.com/singhsamjot/fairweir/blob/v0.3.0/modules/core/src/main/scala/fairweir/core/FairScheduler.scala#L17-L18) that takes the time as an argument, so the gateway, the simulator and the browser lab run the same code, and its rules are [tested as properties](https://github.com/singhsamjot/fairweir/blob/v0.3.0/modules/core/src/test/scala/fairweir/core/FairSchedulerProperties.scala).
- **Charge first, correct later.** Output length is unknown when a request is admitted, so each one is charged an estimate that is [corrected from its actual usage](https://github.com/singhsamjot/fairweir/blob/v0.3.0/modules/core/src/main/scala/fairweir/core/FairScheduler.scala#L71-L72).

The table is simulated. A [separate demo](https://github.com/singhsamjot/fairweir#see-it-on-your-machine) runs the gateway over HTTP against a mock provider. [CI](https://github.com/singhsamjot/fairweir/actions/workflows/ci.yml) checks formatting, runs every test, builds the JAR, and sends plain and streamed chat requests through a running container to that mock. fairweir has not been run against a real provider.

[Live lab](https://singhsamjot.github.io/fairweir/) · [How it works](https://github.com/singhsamjot/fairweir/blob/main/docs/how-it-works.md)

### writemark: read your own writes on a PostgreSQL replica

Asynchronous replicas lag. A session that writes and then reads can miss its own write if that read lands on a replica that has not replayed it yet. Proxies and libraries already fence those reads on WAL position. The idea is not new.

[**writemark**](https://github.com/singhsamjot/writemark) is a Java JDBC library for read-your-writes on PostgreSQL replicas. After a commit it records the primary WAL insert position. Before a later read it waits until a replica has replayed that position, checks that the replica is the same cluster on the same timeline, and otherwise reads from the primary.

This version has been tested against local PostgreSQL, not in production.

[Repository](https://github.com/singhsamjot/writemark) · [Limits of this version](https://github.com/singhsamjot/writemark#limits-of-this-version)

### dropaudit: which Collector processor dropped a missing span

A trace can be complete in the application and missing in the backend because a Collector dropped it. Operators already raise the log level, add a debug exporter, and replay a capture. The idea is not new.

[**dropaudit**](https://github.com/singhsamjot/dropaudit) replays an OTLP capture through pinned otelcol-contrib 0.167.0 and names the processor that dropped each missing span. The command accepts `action: copy` on the one traces routing connector and names every destination that exported a span. If a traces destination pipeline exports to more than one exporter, the result names every exporter that exported the span. The command also audits one logs pipeline. The command also audits one logs routing connector and names every destination that exported a log record. The command also audits `action: copy` on that connector. One log can leave through more than one pipeline.

If one destination drops a span and another exports it, the result is partial and names the dropping processor. One export is not the whole answer. A span that matches no route, with no `default_pipelines`, was omitted by that pinned Collector and named as routing. A route that depends on request metadata is refused unless the replay carries that metadata. A capture does not contain HTTP or gRPC headers. Other connectors stay refused. A traces identity rewrite is not a drop. If a processor changes `span_id` or `trace_id` and the Collector still exported the span, the result names that processor and reports the rewritten identity. That includes a destination processor. A rewrite onto an identity another exported span already carries is reported from the Collector export and is not a drop. If a colliding rewrite is followed by a route, each span is reported from the destinations that received that span. A sibling is not reported as exported, or as dropped, on a destination that never received it. If a rewrite is followed by a filter that omits the rewritten span, the result names that filter. A real filter drop stays a drop. A name rewrite that leaves `trace_id` and `span_id` unchanged can stay exported, including a destination name rewrite after a colliding span-id rewrite. That destination export is paired by the rewritten identity when the destination wrote one span with that identity. If two exported spans still cannot be told apart, the result says so. The renamed span is not reported as dropped. A capture that already carries two spans with the same `trace_id` and `span_id` is kept. When those spans have different names, an export is paired by identity and name. A sibling export is not proof that the other span was exported. If two spans still cannot be told apart, the result says so. The dropped span is not reported as exported. A `groupbytrace` hold on a complete capture is reported from the export after that hold. When `wait_duration` is omitted, this Collector uses 1s. Replay waits longer than that hold, including prefix replay and a destination `groupbytrace`. That result is from this replay of the capture. It does not diagnose a live cluster. A `span_pruning` collapse is reported from the export. A collapsed leaf is reported dropped and named `span_pruning`. The result says this Collector replaced the original span with a summary span. If a later filter omits the summary span, the result names that filter for the collapsed leaves. If a later filter omits the parent, the result names that filter as a drop. When this Collector wrote more than one summary span with the same name, each collapsed leaf is paired to the summary this export carried, using the parent and the attributes that summary kept. If a later filter omits one summary, the result names that filter for that group's collapsed leaves. If a later filter omits every summary with that name, the result names that filter. A collapsed leaf is also paired when that summary's parent is itself a summary span. If a later filter omits a summary parent, the result names that filter for that original parent. The collapsed leaves stay named `span_pruning` unless a later filter also omits the leaf summary. A destination `span_pruning` collapse is reported from that destination export. Original leaf span ids that this destination replaced with a summary span are dropped and named `span_pruning` on that destination. If a copy destination did not prune, those original ids stay exported from that copy destination. If a later destination filter omits the summary, that filter is named for the collapsed leaves on that destination. A `span_pruning` collapse on a routing input pipeline is reported from the export. Original leaf span ids that this Collector replaced with a summary span are dropped and named `span_pruning`. The parent stays exported on the destination that received it when this Collector still exported that parent. If a later destination filter omits the summary, that filter is named for the collapsed leaves.

Two identical log records cannot be told apart. Two spans that share `trace_id`, `span_id`, and name cannot be told apart. A capture whose signal does not match the pipeline is refused. A log that matches no route, with no `default_pipelines`, is reported from what that pinned Collector exported. Two identical routed logs cannot be told apart. Two identical copied logs cannot be told apart. A copy `route() where true` evaluation is not reported as identifying one log record. If one destination drops a log record and another exports it, the result is partial and names the dropping processor. One export is not the whole answer. A logs rewrite is reported from the Collector export and is not a drop. A destination logs rewrite is reported from the Collector export and is not a drop. A real filter drop stays a drop. If a destination rewrite is followed by a destination filter that omits the rewritten record, the result names that filter. Two records that still share an identity after a rewrite cannot be told apart. A logs identity rewrite is reported from the export, even without `log_dedup`. If this Collector still exported the rewritten record, the result is rewritten. If two records still cannot be told apart, the result says so. If a later filter omits that rewritten record, that filter is named. A logs rewrite of both body and time is reported from the export. If this Collector still exported the rewritten record, the result is rewritten. If a later filter omits that rewritten record, that filter is named. A destination rewrite of body and time is reported from that destination export. If two records still cannot be told apart, the result says so. A logs span-id rewrite is reported from the export. If this Collector still exported the rewritten record, the result is rewritten. If a later filter omits that rewritten record, that filter is named. A destination rewrite of those span ids is reported from that destination export. The command does not invent a log identity. If two rewritten records still cannot be told apart, the result says so. A logs rewrite of body, time, and `http.route` is reported from the export. When this Collector still exported the rewritten health-filter logs, the result is rewritten. A later `filter/cart` names that filter. The destination rewrite is reported from `logs/app`. If two rewritten records still cannot be told apart, the result says so. A `log_dedup` collapse is reported from the export. A log record this Collector replaced through `log_dedup` is reported rewritten when that survivor is still in the export. A distinguishable log record this Collector omitted is dropped and named `log_dedup`. If a later filter omits the rewritten survivor, that filter is named. A later logs rewrite after `log_dedup` is reported from the export. If this Collector still exported the rewritten survivor, the result is rewritten. If a later filter omits that rewritten record, that filter is named. An input-pipeline `log_dedup` survivor is followed onto each destination from the export. If a destination processor rewrites that survivor and this Collector still exported it, the result is rewritten. If a destination filter omits the survivor, that filter is named. A logs route that depends on request metadata stays refused. Logs destination fan-out is refused. Metrics stay uncovered. Outlier preservation stays later.

It does not explain SDK or backend loss. A capture does not diagnose a live cluster.

[Repository](https://github.com/singhsamjot/dropaudit)

### lateflag: a duplicate flagged after admission

Two disconnected scanners can each admit the same ticket. Synchronization later names both admissions. The idea is not new.

[**lateflag**](https://github.com/singhsamjot/lateflag) is a local command that applies one admission policy to a fixture and then syncs scanner journals. Run `python3 -m lateflag demo`.

A fixture can change a scanner's reachability. A reconnect uploads local admissions and does not reverse them. A still-disconnected scanner can still admit the same ticket. The final sync still only reports.

Unrestricted disconnected scanners cannot guarantee one admission. Synchronization cannot reverse a physical admission. Assigned-gate policy reduces cross-gate risk and does not make admission unique. Strict online refuses when the authority is unreachable.

This is not a door app and has not been used at a real event.

[Repository](https://github.com/singhsamjot/lateflag) · [Limits of this version](https://github.com/singhsamjot/lateflag#limits-of-this-version)

### Contact

[Portfolio](https://singhsamjot.github.io/portfolio/) · [samjotsinghcode@gmail.com](mailto:samjotsinghcode@gmail.com) · [LinkedIn](https://www.linkedin.com/in/samjot-singh-43363b293/)

BS in Computer Science, San Francisco State University
