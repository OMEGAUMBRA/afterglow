# Afterglow reading preview

Open a local server from this folder.

```sh
python3 -m http.server 4188 --bind 127.0.0.1
```

Then open [the local preview](http://127.0.0.1:4188/). Choose **Try a story example** for fictional conversations, or import your own chat. Source-linked readings work immediately. The optional model controls appear on the Timeline.

The WebGPU model downloads roughly 1 GB or more on first use. Browser support and memory requirements vary. The Chrome built-in option is available on eligible devices. Chat generation runs on the device. See [personal readings](docs/local-readings.md) for limitations and validation details.

Run the tests with `npm test`. No installation is needed for the test suite with a current Node.js version.
