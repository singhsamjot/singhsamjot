I'm a senior full-stack software engineer. I build distributed systems, cloud infrastructure and AI-powered applications in Scala, Java, Python, TypeScript and React.

My main open-source project starts from one question: why do systems stay down after the thing that broke them is fixed?

### Same system, same 12-second fault

<a href="https://singhsamjot.github.io/loadwake/">
  <picture>
    <source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset="chart/narrow-dark.svg">
    <source media="(max-width: 767px)" srcset="chart/narrow-light.svg">
    <source media="(prefers-color-scheme: dark)" srcset="chart/wide-dark.svg">
    <img src="chart/wide-light.svg" alt="Request success rate over 90 seconds for two versions of a checkout system. With unbudgeted retries, success falls to 0% during a 12 second fault and is still 0% when the run ends 63 seconds later. With retry budgets and deadlines, it is back to 100% within 5.3 seconds of the fault ending.">
  </picture>
</a>

The lines show the share of requests that succeed. Both runs have the same services, worker counts, traffic and fault. Only the retry, timeout, queue and deadline policies differ. Across 100 seeds, the [first design](https://github.com/singhsamjot/loadwake/blob/v0.2.0/examples/checkout.yaml) never recovered within the 90-second run, and the [second](https://github.com/singhsamjot/loadwake/blob/v0.2.0/examples/checkout-hardened.yaml) recovered every time.

### loadwake

The chart comes from [**loadwake**](https://github.com/singhsamjot/loadwake), a TypeScript CLI and browser simulator that finds these failures in a service call graph before they ship. You describe services, timeouts and retries in YAML. It injects the fault, says whether the system recovers, and searches for the least invasive fix.

Some of the decisions behind it:

- **Fair comparisons.** Arrivals have [their own random stream](https://github.com/singhsamjot/loadwake/blob/v0.2.0/src/core/simulate.ts#L150-L152), so two policies run with the same seed face identical traffic.
- **Honest amplification.** Attempts are measured against the traffic expected with no retries anywhere in the graph, so a draining queue [isn't mistaken for a retry storm](https://github.com/singhsamjot/loadwake/blob/v0.2.0/docs/architecture.md#metrics).
- **Uncertainty near the tipping point.** One run can mislead, so repeated runs report the failure rate with a [95% Wilson interval](https://github.com/singhsamjot/loadwake/blob/v0.2.0/src/core/ensemble.ts).
- **One engine.** The CLI, the library and the demo's Web Worker share the same pure functions, with a YAML parser as the only runtime dependency.

[Live demo](https://singhsamjot.github.io/loadwake/) · [Architecture and model limits](https://github.com/singhsamjot/loadwake/blob/main/docs/architecture.md) · [Releases](https://github.com/singhsamjot/loadwake/releases)

### Contact

[samjotsinghcode@gmail.com](mailto:samjotsinghcode@gmail.com) · [LinkedIn](https://www.linkedin.com/in/samjot-singh-43363b293/)
