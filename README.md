# Agent Commander plugin index

`index.json` lists plugins people can find on Agent Commander's Browse page. Each entry points at a GitHub repository whose releases carry a signed plugin.

The index is licensed under the [MIT License](LICENSE).

## Listing a plugin grants no trust

The index only suggests where to look. Being listed does not mean anyone reviewed, tested or approved a plugin. Whether a plugin is listed or not, Commander does the same things before it runs it:

1. It downloads the release and checks the publisher's signature and every checksum.
2. It shows the publisher key's fingerprint and what the plugin asks for, such as running a process or reaching a network host.
3. It installs only after you consent, and pins that key for later updates.

An entry's optional `publisher_key_fingerprint` can only make Commander refuse a release signed by a different key. It never replaces your consent. Check the fingerprint against the one the publisher publishes before you consent.

The index lists no versions. The plugin's own releases decide what is current.

## Entry format

`index.json` follows [`schema/plugin-index.schema.json`](schema/plugin-index.schema.json):

```json
{
  "schema": 1,
  "plugins": [
    {
      "id": "acme.notes",
      "repository": "acme/commander-notes",
      "name": "Notes",
      "description": "Keeps notes beside your agents.",
      "publisher_key_fingerprint": "sha256:<64 lowercase hex>",
      "tags": ["notes", "pages"]
    }
  ]
}
```

| Field | Required | Rule |
| --- | --- | --- |
| `id` | yes | The plugin ID its releases are signed for: dotted lowercase, such as `acme.notes`, at most 64 characters |
| `repository` | yes | The GitHub `owner/repo` that publishes the releases. No URL, no tag, no `.git` |
| `name` | yes | Shown on the Browse page, at most 128 characters |
| `description` | no | At most 1,024 characters |
| `publisher_key_fingerprint` | no | `sha256:` and 64 lowercase hex digits |
| `tags` | no | Up to 8 filter words: lowercase letters, digits and `-` |

No other field is accepted. Each `id` and each `repository` may appear only once; repositories are compared without regard to case. The file may be at most 1 MiB and 500 entries.

`schema/plugin-index.schema.json` is a self-contained copy of the schema in Agent Commander's plugin contract: the shared definitions it uses (`dottedId`, `title`, `description`) are inlined.

## Propose an entry

1. Publish at least one signed release of your plugin. The `agent-commander-plugin-template` repository builds one. Check that it installs with `agentctl plugin install OWNER/REPO`.
2. Fork this repository and add one entry to the end of `plugins` in `index.json`.
3. Check it:

   ```sh
   node scripts/validate.mjs index.json
   ```

4. Open a pull request. In its description, give:
   - the release Commander should install;
   - your publisher key fingerprint, if you added `publisher_key_fingerprint`, and where you publish it.

The **Validate** workflow runs the same check on every pull request. It uses no secrets and only Node built-ins.

To change or remove your own entry, open a pull request from an account that can show it controls the repository.

## Files

| Path | Content |
| --- | --- |
| `index.json` | The index |
| `schema/plugin-index.schema.json` | The schema `index.json` must match |
| `scripts/validate.mjs` | Checks an index file: the schema, plus unique IDs and repositories |
| `scripts/test.mjs` | Runs the validator over `test/valid` (must pass) and `test/invalid` (must fail) |
| `.github/workflows/validate.yml` | Runs both scripts on pull requests and on pushes to `main` |
