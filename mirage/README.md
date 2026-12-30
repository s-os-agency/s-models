# Mirage on Neon

Mirage is an independent image-understanding service. The deployed function uses Cactus Mirage, pinned model and runtime revisions. POST /describe accepts RGB bytes as base64, plus width and height; GET / reports process load status. This is a backend interface; the user interface is pending.

Neon project: S-agency, branch: Agents, function: mirage. Deployment requires main.py, .neon/function.json and the official ARM64 libcactus.so from the Cactus 4.2.2 runtime wheel (SHA-256 835f97473f618e9c78d0453c71bada103aa67cdae5f7b12b425414cf8e8bed7d). Model weights are downloaded at runtime from the pinned Hugging Face revision and checked against their SHA-256. The endpoint is currently public; do not send private images without appropriate access controls.
