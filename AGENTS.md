<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Frontend architecture
- Keep Sales data in the existing repository/services layer over browser storage; UI subscribes with useCollection so updates are reflected across pages.
- Keep shareable Sales filters in route search parameters, with shared validation and filtering helpers outside src/routes; route files contain only routing and page composition.
- Generate invoices and spreadsheets on demand in browser event handlers; never load export libraries during SSR.
- Build styled workbooks with the shared ExcelJS export helper and deliver them through ExportButton; this centralizes formats, summary formulas, feedback, and touch-device download activation without changing stored data.
- Keep catalogue pricing editors and coupon validation in reusable feature modules; saved changes use domain services and never rewrite historical order prices.
- Compose reports from the shared analytics helpers and date ranges so dashboard and exports use the same calculations.
- Use the shared fulfilment sequence and guarded next-stage helper for workflow controls; historical non-fulfilment statuses remain readable without becoming selectable transitions.
