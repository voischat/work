---
name: update-user-manual
description: Update the VitePress user manual and its screenshots after a console feature change. Use when a change alters a user-facing flow, a page, a dialog or its copy in apps/website, or when docs/ pages or docs/assets screenshots need to be added, replaced or re-verified.
---

# Update the user manual

`docs` is the VitePress user manual. When a feature change needs matching docs or screenshots:

1. **Start the local server**

   ```bash
   pnpm dev:prod
   ```

   Read the `Local:` line from the log for the port; Vite picks another one when 5173 is taken.

2. **Log in and take screenshots**

   Use `ego-browser` with the QA account and capture the real interaction:

   - Account: `$WEILA_QA_ACCOUNT`
   - Password: `$WEILA_QA_PASSWORD`
   - Run the script through `ego-browser nodejs`:

     ```js
     const driver = await import('<repo>/.claude/skills/lib/ego-driver.ts')
     const task = await taskSpace('weila docs screenshots')
     const page = task.page('p1')
     await driver.ensureLogin(page, '<Local: URL>', process.env.WEILA_QA_ACCOUNT, process.env.WEILA_QA_PASSWORD)
     console.log(await page.snapshot())
     await page.screenshot({ path: '<repo>/docs/assets/xxx.png' })
     await task.finish({ keep: [] })
     ```

   `page.screenshot` needs an absolute path. Save new screenshots under `docs/assets/` with a kebab-case descriptive name; when replacing an existing screenshot, keep the filename so markdown references stay valid.

3. **Update the content**

   - Markdown lives in `docs/` and its subdirectories; pages in a subdirectory reference screenshots as `../assets/<filename>.png`.
   - A new or split category also needs a `sidebar` entry in `docs/.vitepress/config.mts`.
   - After deleting or moving a page, check the links on `docs/index.md`.

4. **Build**

   ```bash
   pnpm docs:build
   ```

   The build must succeed and `docs/.vitepress/dist/` must contain the new pages and images.

5. **Clean up**

   - End the ego-browser TaskSpace with `task.finish({ keep: [] })`.
   - Stop the `pnpm dev:prod` process you started.
   - Check `git status` and revert unrelated generated changes such as `apps/website/src/components.d.ts`.
