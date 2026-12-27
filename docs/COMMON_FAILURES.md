# Common failures

| Symptom | Evidence and response |
| --- | --- |
| A public page loads but playback cannot be integrated | Confirm the operator's documented external interface and approved exact media. Directory links, embedded players, and public catalogue metadata do not establish native delivery. Record the disposition in the [provider ledger](../catalog/PROVIDER_STATUS.json). |
| `fetchv2` reports success but the body is unusable | Inspect numeric status, dropped/observed bytes and known final URL. Parse the body once in the documented format and test on the target host. [Fetchv2 reference](research/synthetiq-ecosystem/FETCHV2_REFERENCE.md) |
| The request times out while the app remains busy | Separate native deadline from JavaScript scheduling. `Promise.race` cannot cancel a native operation and historical target builds may omit timers. [Runtime reference](research/synthetiq-ecosystem/RUNTIME_ARCHITECTURE.md) |
| Infinite scroll repeats cards or closes too early | Record actual page identities and result totals. Fail a conflicting page and permit a clean refresh. Treat last-page and transport errors differently. [Discovery reference](research/synthetiq-ecosystem/DISCOVERY_CAPABILITIES.md) |
| A static tester disagrees with the guide | The reviewed tester rejects documented V2 and Music fixtures and accepts some invalid V3/V4 variants. Compare exact requirements and run actual handlers. [Contract references](research/synthetiq-ecosystem/MODULE_CONTRACTS.md) |
| FFmpeg exits successfully with no seek output | Check actual decoded frames and audio. The owned fMP4 control reproduced this with FFmpeg 7.1.5. [Owned fixture evidence](ascendancy-owned-playback-control.md) |
| A working device version has different signed bytes | Match the exact catalogue, versioned package, known publisher key and checksum. Give changed bytes a new version. [Release preflight](PACKAGING_AND_RELEASE.md) |
