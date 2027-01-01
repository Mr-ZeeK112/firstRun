# Installation and startup results

Select a project to open the exact source revision. The table shows the final prepared attempts. See [conditions and limitations](README.md). A dash in the local column means no local guide step was checked.

## Ten incomplete startup checks

- **sahat/hackathon-starter** — The application expects BASE_URL and other local settings. No credentials were supplied.
- **gothinkster/node-express-realworld-example-app** — The start script calls Nx, which was absent from the production dependencies.
- **bradtraversy/node_passport_login** — The server tried to listen on port 5000. The sandbox blocks sockets.
- **mdn/express-locallibrary-tutorial** — The server process exceeded 12 seconds. No service readiness was verified.
- **heroku/node-js-getting-started** — The process exited with code 0. The sandbox blocks listening sockets, so the server remains unconfirmed.
- **socketio/chat-example** — The SQLite native binding was absent. Automatic installation scripts were disabled.
- **taniarascia/webpack-boilerplate** — The start script needs cross-env, which was absent from the production dependencies.
- **louislam/uptime-kuma** — The server could not find the built frontend in dist/index.html.
- **hagopj13/node-express-boilerplate** — PM2 could not connect to its local socket. The attempt timed out.
- **vercel/serve** — The help command tried to inspect network interfaces. The isolated environment blocked it. Built before installation.

## All 100 projects

| Project | Previously unassessed | Local steps | Install | Test | Startup |
|---|---|---:|---|---|---|
| [expressjs/express](https://github.com/expressjs/express/tree/2b40687138943154feb41dbf378b3c795db54c72) | No | 4 | passed | import | passed |
| [sahat/hackathon-starter](https://github.com/sahat/hackathon-starter/tree/e62029faa925a8d0ed9d963f3029afa8aa5585c7) | No | 6 | passed | app | failed |
| [gothinkster/node-express-realworld-example-app](https://github.com/gothinkster/node-express-realworld-example-app/tree/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b) | No | 2 | passed | app | failed |
| [bradtraversy/node_passport_login](https://github.com/bradtraversy/node_passport_login/tree/6545697043ad713aa1e46da214a13c952a9611ea) | No | 5 | passed | app | failed |
| [mdn/express-locallibrary-tutorial](https://github.com/mdn/express-locallibrary-tutorial/tree/c58e408e8634765f0e32e60dd85de9f3dd65063d) | No | 8 | passed | app | timed out |
| [heroku/node-js-getting-started](https://github.com/heroku/node-js-getting-started/tree/8225dc9aa2da5bf03c63b97bf7a05ca9ff3aeb37) | No | 2 | passed | app | unconfirmed |
| [socketio/chat-example](https://github.com/socketio/chat-example/tree/07a183a618aea3e1c7f63c8d9bb1fcb78a1e99e8) | Yes | — | passed | app | failed |
| [taniarascia/webpack-boilerplate](https://github.com/taniarascia/webpack-boilerplate/tree/4b2fb72fc022708c27c9ff88011b9c20cce61394) | No | 3 | passed | app | failed |
| [louislam/uptime-kuma](https://github.com/louislam/uptime-kuma/tree/f890e8941de7c53c782f225b5ed4012b097bd699) | No | 16 | passed | app | failed |
| [hagopj13/node-express-boilerplate](https://github.com/hagopj13/node-express-boilerplate/tree/179ae84efec61b14206d0305d941daed6c6d07f9) | No | 14 | passed | app | timed out |
| [typicode/json-server](https://github.com/typicode/json-server/tree/e1c0e35969caf72df65f6f5e394b366d3c81fca9) | Yes | — | passed | cli | passed |
| [vercel/serve](https://github.com/vercel/serve/tree/fdb65e3ab49518711d5f6019e30c0e2f0bb7aebe) | No | 5 | passed | cli | failed |
| [axios/axios](https://github.com/axios/axios/tree/e9c14fc86c19d0ae803f6b4f0cb318e6c94b1787) | No | 16 | passed | import | passed |
| [fastify/fastify](https://github.com/fastify/fastify/tree/cacaf30e2d2b7e476baa06760ccf9aea4cd1d49a) | Yes | 1 | passed | import | passed |
| [juliangarnier/anime](https://github.com/juliangarnier/anime/tree/271ec6787976305647d63cb4d406a8b3ca4fe447) | No | 15 | passed | import | passed |
| [hakimel/reveal.js](https://github.com/hakimel/reveal.js/tree/e240e175232fa2de660a02bc0d7bf5f655b159bb) | Yes | — | passed | import | passed |
| [chartjs/Chart.js](https://github.com/chartjs/Chart.js/tree/1c935269fb6950c500804d2539eb3ad5ea26343c) | Yes | 40 | passed | import | passed |
| [iamkun/dayjs](https://github.com/iamkun/dayjs/tree/64ab52953f8146a8d45f6cff90b0e3fe4e2a0111) | No | 2 | passed | import | passed |
| [markedjs/marked](https://github.com/markedjs/marked/tree/91c6660ed7171f2170a164c160dc848feb71411a) | No | 11 | passed | cli | passed |
| [prettier/prettier](https://github.com/prettier/prettier/tree/395fd1869d7207d88155f2176247fb44aced48e1) | No | 7 | passed | cli | passed |
| [lodash/lodash](https://github.com/lodash/lodash/tree/2b5e6f7399a7b48005140b5d5c6bc6c0e62919a8) | No | 5 | passed | import | passed |
| [chalk/chalk](https://github.com/chalk/chalk/tree/96a79b9fd859b1d0b9e2d2a6ea53803262f22a7f) | Yes | — | passed | import | passed |
| [sindresorhus/ora](https://github.com/sindresorhus/ora/tree/413994cb92cc3e895203ac02dae7aa7b75c01e76) | Yes | — | passed | import | passed |
| [yargs/yargs](https://github.com/yargs/yargs/tree/3f99b828f79b0e3a75acc9be0ce9eac571e6e363) | Yes | — | passed | import | passed |
| [tj/commander.js](https://github.com/tj/commander.js/tree/6d7d1143f1a681dae2116f216cf255212a6208f8) | No | 2 | passed | import | passed |
| [expressjs/generator](https://github.com/expressjs/generator/tree/a1f384101a59cbade670e09b4d6f267c0759e9f1) | Yes | — | passed | cli | passed |
| [koajs/koa](https://github.com/koajs/koa/tree/573597e51e5b7af56bcc3b3fde376bd10e96b81d) | No | 10 | passed | import | passed |
| [expressjs/cors](https://github.com/expressjs/cors/tree/5317ebe670db2aaebc1d496eb5d33493deefb3ed) | Yes | — | passed | import | passed |
| [expressjs/morgan](https://github.com/expressjs/morgan/tree/b1272e70812dbc504321eeb5a43d14b0822c150d) | Yes | — | passed | import | passed |
| [helmetjs/helmet](https://github.com/helmetjs/helmet/tree/6a011e7678f6e9f373b0057c57d8f4be880a87a9) | Yes | — | passed | file | passed |
| [expressjs/body-parser](https://github.com/expressjs/body-parser/tree/3767560e6de1fa7f981590545d4b1190890f5391) | Yes | — | passed | import | passed |
| [expressjs/session](https://github.com/expressjs/session/tree/6f32312b6fcec056db7566e8d4f56cf8c1df87f3) | Yes | — | passed | import | passed |
| [motdotla/dotenv](https://github.com/motdotla/dotenv/tree/4c5450405612e4368e0d46d44da01942cf22a707) | No | 4 | passed | import | passed |
| [remy/nodemon](https://github.com/remy/nodemon/tree/0285b6a830a13b4b9b10e26a5c44e6dad31340c3) | Yes | — | passed | cli | passed |
| [node-fetch/node-fetch](https://github.com/node-fetch/node-fetch/tree/8b3320d2a7c07bce4afc6b2bf6c3bbddda85b01f) | No | 2 | passed | import | passed |
| [jquense/yup](https://github.com/jquense/yup/tree/ff31eee8a2b10c938bb3a22544d9e33957a8cf01) | Yes | — | passed | import | passed |
| [date-fns/date-fns](https://github.com/date-fns/date-fns/tree/a9739fb3e5384a810e90d7376446f6d84ecc5029) | No | 2 | passed | import | passed |
| [sindresorhus/got](https://github.com/sindresorhus/got/tree/4167819633e1f340d1279e35a9996676dcbbc35f) | Yes | — | passed | import | passed |
| [pinojs/pino](https://github.com/pinojs/pino/tree/4a3746efaa3d36c9fcc64d5cb47edbba69dce9a7) | Yes | — | passed | import | passed |
| [winstonjs/winston](https://github.com/winstonjs/winston/tree/ff0b79de8562bb322c390fbc82fe71c11f373428) | No | 4 | passed | import | passed |
| [uuidjs/uuid](https://github.com/uuidjs/uuid/tree/4337511b5539394296d45d1ce3e07daa51ce968a) | No | 5 | passed | cli | passed |
| [ai/nanoid](https://github.com/ai/nanoid/tree/194748e3074ecf4252bde95afabf28141b83aade) | Yes | — | passed | import | passed |
| [jashkenas/underscore](https://github.com/jashkenas/underscore/tree/6b47c22d0271cc166391de342a71b024a609a48c) | No | 5 | passed | import | passed |
| [jashkenas/backbone](https://github.com/jashkenas/backbone/tree/79ce81ea7c55ab440fc201c964fe44706e5c57ac) | Yes | — | passed | import | passed |
| [jquery/jquery](https://github.com/jquery/jquery/tree/1bb74a971d615351d3b9af62ef8a0f0e4b1a6286) | No | 27 | passed | import | passed |
| [moment/moment](https://github.com/moment/moment/tree/c2a703a4d84aa57ee2722ff8fb4a8016279fb3c4) | No | 15 | passed | import | passed |
| [isaacs/node-glob](https://github.com/isaacs/node-glob/tree/ac0c63f8803609e4cce4580815f87fa94d09ecae) | No | 11 | passed | import | passed |
| [npm/node-semver](https://github.com/npm/node-semver/tree/10745038c12c6f98e0079b3f28365f28bf74f8e2) | No | 2 | passed | import | passed |
| [highlightjs/highlight.js](https://github.com/highlightjs/highlight.js/tree/5928b0971a17a11f435604ead10b3af3dc3d5cd6) | No | 10 | passed | import | passed |
| [expressjs/cookie-parser](https://github.com/expressjs/cookie-parser/tree/1f2a3a2037c4efe01605e064e7cc326008be7287) | Yes | — | passed | import | passed |
| [psf/requests](https://github.com/psf/requests/tree/c184a0aa7339f34552864ca8adcd1b9b5191e9ea) | Yes | 1 | passed | import | passed |
| [pallets/flask](https://github.com/pallets/flask/tree/49943b5a94413a530761350f04e896f76e8d620e) | Yes | 1 | passed | cli | passed |
| [pallets/click](https://github.com/pallets/click/tree/fb0a8e1a6283e5267478120a6cc0a01909fff3b0) | Yes | 4 | passed | import | passed |
| [pallets/jinja](https://github.com/pallets/jinja/tree/b09c8735acaa4c2672efd24a254c417c161c0ded) | Yes | — | passed | import | passed |
| [pallets/werkzeug](https://github.com/pallets/werkzeug/tree/8c997aa1b7b7ebdf837be46896f26e1ac5d57ef9) | Yes | — | passed | import | passed |
| [pallets/itsdangerous](https://github.com/pallets/itsdangerous/tree/672971d66a2ef9f85151e53283113f33d642dabd) | Yes | — | passed | import | passed |
| [pallets/markupsafe](https://github.com/pallets/markupsafe/tree/4e111271b1494995708a9e878a10829b5e10c7ba) | Yes | — | passed | import | passed |
| [pallets/quart](https://github.com/pallets/quart/tree/f60ff61dfa6011e2a43e3693256d737ffae6cfba) | No | 5 | passed | cli | passed |
| [encode/httpx](https://github.com/encode/httpx/tree/e347fb5e93b91f7cf63a575f595f33db8d90fe20) | Yes | 10 | passed | import | passed |
| [encode/starlette](https://github.com/encode/starlette/tree/a82d6354056b4a4e6454d95868677077b7fbb60d) | Yes | 5 | passed | import | passed |
| [encode/uvicorn](https://github.com/encode/uvicorn/tree/2a9369d442e16d565f51f70d3520dfd7cfcbc87b) | Yes | 5 | passed | cli | passed |
| [fastapi/fastapi](https://github.com/fastapi/fastapi/tree/0a3e1fb457630be2825290c25cb681d915560c32) | Yes | — | passed | import | passed |
| [fastapi/typer](https://github.com/fastapi/typer/tree/df43d462110b7ae60c85fa1f9012e3ff14b498a2) | Yes | — | passed | import | passed |
| [pydantic/pydantic](https://github.com/pydantic/pydantic/tree/46d5cfee040fbf054d1cf761dc834b7c70bcdfbb) | Yes | 1 | passed | import | passed |
| [pydantic/pydantic-settings](https://github.com/pydantic/pydantic-settings/tree/533010f0509559a6d4bc44ea72f721e69e23f77b) | Yes | — | passed | import | passed |
| [python-poetry/poetry](https://github.com/python-poetry/poetry/tree/1f82b0cfe5e50b3e8a79458ccbac9df67b82a76c) | No | 3 | Alternate | cli | passed |
| [psf/black](https://github.com/psf/black/tree/25038c7b9c4febfc3a9236d4b90f083bebcf3cc2) | Yes | 2 | passed | cli | passed |
| [pytest-dev/pytest](https://github.com/pytest-dev/pytest/tree/653e9c293291b41b9681f814cdfd15bae43b9cfa) | No | 16 | passed | cli | passed |
| [pytest-dev/pytest-cov](https://github.com/pytest-dev/pytest-cov/tree/a8cb1260170754f2aff9022cfd252c488098e813) | No | 7 | passed | import | passed |
| [pytest-dev/pytest-asyncio](https://github.com/pytest-dev/pytest-asyncio/tree/1e5b49b99e5b6bdbf9c37739f1777884b6d22a73) | Yes | — | passed | import | passed |
| [tox-dev/tox](https://github.com/tox-dev/tox/tree/9b921f9cf49d0760f2b0281d2c639dd11ae9b79d) | Yes | 20 | passed | cli | passed |
| [python-trio/trio](https://github.com/python-trio/trio/tree/793f2671244b31ceec3c9159dba9545c275e493c) | Yes | 2 | passed | import | passed |
| [agronholm/anyio](https://github.com/agronholm/anyio/tree/4078afb6268031c0268f32108a97a99c3265ff73) | Yes | 2 | passed | import | passed |
| [urllib3/urllib3](https://github.com/urllib3/urllib3/tree/ab27bad433786d7b233cbd58d27bd9e20efd1914) | No | 8 | passed | import | passed |
| [aio-libs/aiohttp](https://github.com/aio-libs/aiohttp/tree/2413791790e00e00c539325eb82c4cc628d4c3f5) | Yes | 1 | passed | import | passed |
| [boto/boto3](https://github.com/boto/boto3/tree/6b608a2fd11662a5df586d513f8526255a156236) | No | 7 | passed | import | passed |
| [jazzband/pip-tools](https://github.com/jazzband/pip-tools/tree/882ff3fd282f8a0c12791880d9d47007956f3cfb) | Yes | 3 | passed | import | passed |
| [pypa/pip](https://github.com/pypa/pip/tree/a7ab6dae11d126342e0ec2e4e51837636d70d719) | Yes | 11 | passed | cli | passed |
| [pypa/build](https://github.com/pypa/build/tree/d32859f0a174b6911526441fa5ebf541551868b8) | Yes | 4 | passed | import | passed |
| [pypa/wheel](https://github.com/pypa/wheel/tree/f5ccd6db79dd9f1de9497ddb72bc022583a5c51c) | No | 4 | passed | cli | passed |
| [pypa/virtualenv](https://github.com/pypa/virtualenv/tree/63129fe2c1a9afa0d84cca0aa991a803ff9d19ce) | Yes | 18 | passed | cli | passed |
| [pypa/packaging](https://github.com/pypa/packaging/tree/2903858e691f5e135cd4b95c2f7667b942da90ae) | Yes | 8 | passed | import | passed |
| [pypa/sampleproject](https://github.com/pypa/sampleproject/tree/621e4974ca25ce531773def586ba3ed8e736b3fc) | Yes | — | passed | cli | passed |
| [pypa/twine](https://github.com/pypa/twine/tree/ecad921d4a44091bf01d5b9ec8833d51bfdf58eb) | Yes | 1 | passed | cli | passed |
| [pypa/pipx](https://github.com/pypa/pipx/tree/0804e40807c333b5fac3a3432747054ae26eed91) | No | 9 | passed | cli | passed |
| [pypa/setuptools](https://github.com/pypa/setuptools/tree/049ae8e3083514378aedb352a2017fbc306bd126) | Yes | 8 | passed | import | passed |
| [Textualize/rich](https://github.com/Textualize/rich/tree/7d1483398facc2a90e7dd247cf5a355980fb2d97) | No | 3 | passed | import | passed |
| [Textualize/textual](https://github.com/Textualize/textual/tree/f69e7d783f28bea326823a6a8d03ac7c2f4e6a18) | Yes | 4 | passed | import | passed |
| [tqdm/tqdm](https://github.com/tqdm/tqdm/tree/58cfdc637a73d96aa9b0869438727e6eb1e47585) | Yes | 2 | passed | cli | passed |
| [python-attrs/attrs](https://github.com/python-attrs/attrs/tree/23fde017483ad355062e9d82f133db71064b03d0) | No | 10 | passed | import | passed |
| [henriquebastos/python-decouple](https://github.com/henriquebastos/python-decouple/tree/0573e6f96637f08fb4cb85e0552f0622d36827d4) | No | 2 | passed | import | passed |
| [theskumar/python-dotenv](https://github.com/theskumar/python-dotenv/tree/3343253353f8a1a3acef6b2563c8f9a5d3206a4c) | No | 6 | passed | cli | passed |
| [python-humanize/humanize](https://github.com/python-humanize/humanize/tree/5455ef847853c62582bcb03092e85b042ab45ad8) | No | 6 | passed | import | passed |
| [python-babel/babel](https://github.com/python-babel/babel/tree/0e03dd244135d84927626faa1f4f7a13ff69b84d) | No | 3 | passed | import | passed |
| [PyCQA/flake8](https://github.com/PyCQA/flake8/tree/7773f57fbe72d55f0bc32908ed4b81c34b8d3a29) | Yes | 3 | passed | cli | passed |
| [PyCQA/isort](https://github.com/PyCQA/isort/tree/96ddb65c1e2f80d653056a944a3d69e28bcb28a4) | Yes | 2 | passed | cli | passed |
| [PyCQA/pycodestyle](https://github.com/PyCQA/pycodestyle/tree/b157cc3b7e73870a87d59151001b9687395c73a2) | No | 4 | passed | cli | passed |
| [PyCQA/mccabe](https://github.com/PyCQA/mccabe/tree/7f9921b7c4eef88d3926b94d8b52f732255833db) | Yes | 1 | passed | import | passed |
| [pylint-dev/pylint](https://github.com/pylint-dev/pylint/tree/99647994e72f32e1808a007d8986e73afccc009c) | Yes | — | passed | cli | passed |
| [pygments/pygments](https://github.com/pygments/pygments/tree/20a546bcd3567d637bac057203fc156a9e5823a6) | No | 6 | passed | import | passed |
