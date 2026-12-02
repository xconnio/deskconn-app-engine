# deskconn-app-engine

Renders manifest apps in the Deskconn clients. An app is a folder of YAML (`app.yaml` and its
screens) that lives on a desktop. The mobile app (Flutter, `dart/`) and the web app (Vue, `web/`)
fetch it from the desktop and draw it, and its buttons, sliders and cards call procedures that a
service on that desktop serves.

```
blocks/      predefined blocks apps include, e.g. app-engine/blocks/button.yaml
dart/        Flutter renderer, used by deskconn-mobile-app
web/         Vue renderer, used by deskconn-web-app
examples/    hello-world and remote-control apps
```

## Running the whole flow

You need a desktop with Deskconn set up (`deskconnd` running and the machine paired with your
account), and the mobile or web app signed in to the same account.

1. **Start the service the app calls.** For the Remote Control example, that's
   [remotecontrol-app](https://github.com/xconnio/remotecontrol-app) on the desktop:

   ```bash
   cd remotecontrol-app
   make build
   make run
   ```

   It registers its procedures on deskconnd's local socket, and keeps retrying until deskconnd
   is up.

2. **Register the app on the desktop.** From this repository, with the machine's name as
   `desk machine ls` shows it:

   ```bash
   desk app register <machine> examples/remote-control
   desk app ls <machine>
   ```

   Run `register` again after changing the app's YAML; it replaces the app with the same id.
   `desk app unregister <machine> remote-control` removes it.

3. **Open it in a client.** Open the machine in the mobile or web app: the app shows in the
   machine's apps. Blocks for features the desktop doesn't have (e.g. brightness without a
   backlight) are hidden.

## Using a local copy in the clients

The clients depend on this repository's `main` from GitHub. To try local changes:

- **Mobile** (deskconn-mobile-app): add `pubspec_overrides.yaml` next to its `pubspec.yaml`, then
  build and install:

  ```yaml
  dependency_overrides:
    app_engine:
      path: /path/to/deskconn-app-engine/dart
  ```

  ```bash
  flutter clean
  flutter build apk --release --target-platform android-arm64
  adb install -r build/app/outputs/flutter-apk/app-release.apk
  ```

  Delete `pubspec_overrides.yaml` afterwards, and don't commit it.

- **Web** (deskconn-web-app): point the dependency at the local copy, then run the dev server:

  ```bash
  npm install /path/to/deskconn-app-engine
  npm run dev
  ```

  Revert `package.json` and `package-lock.json` afterwards.

## Tests

```bash
cd dart && flutter test && flutter analyze
cd web && npm install && npm test && npm run typecheck
```

The predefined blocks are also embedded in `dart/lib/src/blocks.dart` and `web/src/blocks.ts`;
when you add or change a file in `blocks/`, update both, and the tests check they match.

## Writing an app

Start from `examples/hello-world`. `app.yaml` names the app, its key exchange procedure and its
screens; each screen has a `layout`, a grid of blocks. A block either includes a predefined one with its fields:

```yaml
- id: lock
  include: app-engine/blocks/button.yaml
  label: Lock
  icon: icons/lock.png
  call: com.deskconn.remotecontrol.screen.lock
```

or defines its own `block` with `state`, `on_mount`, `refresh` and a `component`. Each file in
`blocks/` documents its fields at the top.
