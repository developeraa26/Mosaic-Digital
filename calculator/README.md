# Ledger Plus package cost calculator

A five-step calculator: business, volumes, tax status, services, then your details.

- Visitors choose their package. The price shows only after they send their details.
- The page has no prices: not on steps 1-5, not in the page source.
- When they send the form:
  - the lead goes to Zoho CRM;
  - the team gets an email;
  - the client gets an email with the PDF quotation attached (both with the full breakdown);
  - the page shows the total (the server's figure). The services under it are blurred, with placeholder amounts.
- There is no PDF download on the page.

Prices come from the "Calculator" sheet of `Ledger_Plus_Package_Cost_Calculator.xlsx`. They are annual and include 5% VAT. The full contract is in `SPEC.md`.

## What is on the site (11 Dec 2026)

- **Draft page 941, "Build Your Package"**, slug `package-calculator`, template Elementor Full Width.
  - Preview, logged in: https://ledgerplus.ae/?page_id=941&preview=true
  - Edit: https://ledgerplus.ae/wp-admin/post.php?post=941&action=elementor
  - It holds the navy hero, a Shortcode widget `[lp_package_calculator]`, and an Elementor Pro form "Ledger Plus package calculator" (CSS class `lp-calc-form`). The plugin moves that form into step 5.
  - The stored `_elementor_data` matches `page/out/page.json` exactly: MD5 `1c5a855244fee8a34abc0c0e86d4e7d9`, 20,273 characters.
- **Plugin `ledgerplus-calculator`: 1.1.0 is live; 1.2.0 is ready to install.**
  - 1.2.0 is the client's request of 11 Dec 2026: "here we can use Annual transactions upto instead of this and Price breakdown is appearing Only total cost should appear rest should be blur. In the last image should be only CT filing."
    - Annual transactions read "Up to …". Corporate Tax is filing only (AED 1,500). The thank-you screen shows the total; the per-service breakdown is in the PDF quotation.
    - The step 3 question "Is your business registered for Corporate Tax?" stays and is still required. Zoho, the team email and the PDF still get the answer; it no longer changes the price.
  - 1.1.0 was the request of 27-28 Nov: "no need to show the cost in every step. need to show only after submit personal details."
  - The zip is `plugin/ledgerplus-calculator-1.2.0.zip`, SHA-256 `3378d6a81c9336df28f316f65dafbd7a39623d9989e7443dae825e3ffcfb3a0b`.
  - The source is in `plugin/ledgerplus-calculator/`.
  - The page and `page/out/page.json` are unchanged: only the plugin changes. (`page/preview.py`, which only renders the preview screenshots, now takes its team email sample from the plugin.)

## Go-live steps

1. **Install the plugin:** Plugins > Add New > Upload Plugin, choose `ledgerplus-calculator-1.2.0.zip`, then Install Now.
   - 1.1.0 is installed, so WordPress asks what to do: choose **Replace current with uploaded**.
   - Then Activate, if the plugin is not active yet.
2. **Preview the draft** (link above) at desktop and phone width.
   - Steps 1-5 show no price. Step 2 reads "Up to 1,000 transactions a year" and so on. Step 4 shows "Corporate Tax filing". Step 5 lists the chosen services under "Your package".
3. **Send one test quotation** to an inbox you can read, with phone `050 123 4567`. Then check:
   - The page shows the reference and the total. The services under the total are blurred, with "Your full price breakdown is in the PDF quotation we've emailed to …".
   - The client email arrives with the PDF attached. Both show every service with its amount.
   - The team email reaches info@ledgerplus.ae.
   - In Zoho CRM, the new lead has:
     - Lead Form "Ledgerplus Package Calculator";
     - Lead Source "Website";
     - Owner, the same as the hero form's leads;
     - a Description with the company and the estimate breakdown on separate lines ("Annual transactions: Up to …", "Corporate Tax: Already registered / Not registered", "- Corporate Tax filing: AED 1,500").
   - The phone in Zoho keeps its +971 country code.
4. **Zoho picklist:** if "Lead Form" is a picklist in Zoho, add the value `Ledgerplus Package Calculator`. Otherwise Zoho may reject the value or leave it blank.
5. **Publish** the page and link to it, for example from Pricing or the menu.
6. Delete the test lead from Zoho, and the test entry from Elementor > Submissions.

## How it works

- **Pricing runs only on the server.**
  - The browser gets the choices and labels without prices (`LP_Calc_Pricing::browser_config()`). Prices cannot be read from the page source, the plugin's JS and CSS, or its `readme.txt` (a public file).
  - The page sends the selection (`lpc_*`) and leaves the figure fields empty.
  - On submit, the server prices the selection (`LP_Calc_Pricing`). It writes the hidden fields `quote_ref`, `quote_total`, `quote_summary`, `field_lead_form`, `lead_source` and the `lpc_*` fields before Zoho and the team email run: at `elementor_pro/forms/process` and again in `actions_before`, so one hook is enough. A visitor cannot change the figures that reach the CRM.
  - The result screen shows the server's reference and total. This is the first time the visitor sees a price.
- **The thank-you screen shows the total only** (1.2.0).
  - The server's answer to the page (`lp_quote`) carries the total and, for each service, its name and a short detail without a price ("Up to 10,000 transactions a year"). It carries no per-service amount.
  - The page lists the services under the total, blurred, each with the placeholder "AED 0,000". Un-blurring the page in the browser's developer tools shows no real price.
  - A caption over the top of the rows, right under the total (under the rows for one or two services), says where the breakdown is: "Your full price breakdown is in the PDF quotation we've emailed to …", or "A Ledger Plus advisor will send you the full price breakdown." when the client email was not sent. Screen readers read the caption, not the blurred rows.
  - The PDF quotation, the client email, the team email and the Zoho Description keep the full breakdown with amounts.
- **A form action fails** (for example the Zoho add-on cannot reach Zoho):
  - if the client email went out, the page shows the result with the total, as usual;
  - if it did not, the page shows "Something went wrong. Please try again, or email info@ledgerplus.ae." and the server's answer carries no figures. A retry sends a second lead to the team.
- **Client email:**
  - sent through `wp_mail`, so it uses WP Mail SMTP;
  - Reply-To is info@ledgerplus.ae;
  - the attachment is `Ledger-Plus-Quotation-<ref>.pdf`;
  - the PDF is built in PHP (no library), written to a temp folder while the email is sent, then deleted.
- **Rate limits:**
  - 5 quotations per IP per hour;
  - 3 per mailbox per 24 hours (case, "+tag" and Gmail dots ignored);
  - 30 client emails per hour across the site. Past that cap the lead still reaches Zoho and the team; only the client email is skipped.
  - Change the limits with the `lp_calc_rate_limits` filter.
- **Validation:** names, company and the "Other" activity reject web or email addresses, so the PDF cannot be used to send links to strangers. The phone needs 6-25 characters and at least 6 digits.
- **Prices:** to change them, use the `lp_calc_config` filter (see `plugin/ledgerplus-calculator/readme.txt`). The server, the PDF and the emails use it. The page never gets the prices; it gets only the choices and labels. Do not put prices in labels or descriptions: a label with a price is replaced by the plugin's own label, and a description with a price is left out.
  - Since 1.2.0 the Corporate Tax price key is `ct` (filing, AED 1,500, whatever the step 3 answer). A filter written for 1.1.0 keeps working: it still gets `ct_registered` and `ct_not_registered`, both at the filing price, and a `ct_registered` it sets or adjusts (`+= 200`) becomes the filing price; `ct_not_registered` is no longer used.

## Things to know

- **The price needs a submission.** A visitor who compares several packages sends the form each time, so:
  - each try is a lead in Zoho and an email to the team;
  - the rate limits come sooner: 5 quotations per IP an hour, 3 per mailbox a day.
  - Past a limit the form says: "You have requested several quotations already. Please try again later or email info@ledgerplus.ae." The "Need a hand?" box next to the form gives +971 50 342 0832 and info@ledgerplus.ae.
  - If the team sees this often, raise the limits with the `lp_calc_rate_limits` filter.
- **Past the site-wide cap** (30 client emails an hour), the total still shows on the page, with "We could not email your quotation just now, so a Ledger Plus advisor will send it to ... shortly." and the caption "A Ledger Plus advisor will send you the full price breakdown."
- **Behind a CDN or proxy:** the IP limit uses `REMOTE_ADDR`. If the site sits behind a CDN that does not restore the visitor IP, all visitors share one limit; fix it with the `lp_calc_client_ip` filter.
- **Arabic and other non-Latin names:** the PDF uses the standard Helvetica font. Names in Arabic script show as "—" in the PDF; the email shows them correctly.
- **No BCC:** the team email goes to info@ledgerplus.ae only. The hero form also BCCs a second address; add it here under Actions After Submit > Email if wanted.
- **Phone default country:** UAE (+971). The hero form defaults to India.
- **"What happens next":** the email and the result screen promise contact "within one business day". Change the wording if that is not the team's standard.
- **Separate price lists:** the calculator's prices are not the shop's AED 1,999 E-Invoicing Starter package.
- **The Excel example is now AED 6,500.** The workbook's example (accounting, VAT registered, Corporate Tax not registered, payroll up to 20) was AED 7,000 with Corporate Tax registration and filing at AED 2,000. With Corporate Tax filing at AED 1,500 it is AED 6,500.
- **readme.txt has no amounts.** It is a public file in the plugin folder, so its 1.2.0 changelog says "Corporate Tax is filing only (one price, whatever the registration status)" instead of "(AED 1,500)".

## Tests

`bash calculator/test/run-all.sh` runs everything below and prints a summary. Generated files go to `test/out/` (git-ignored). The last run, on 11 Dec 2026, was all green.

- **Page:** the page builder and its checks.
- **PHP:** 360 unit tests, including `browser_config()` without prices (also when a filter writes prices into every label), the shortcode output without amounts, the quote fields on every server path, and a failed form action. For 1.2.0: Corporate Tax at AED 1,500 for both answers with no registration wording, the 1.1.0 `ct_registered` filter key (set, or adjusted with `+= 200` without a PHP warning), each service card's own description when a filter puts a price in every description, "Up to" in the quote lines, "Your package", the summary and the PDF (pdftotext), and `lp_quote` with the total as its only amount for 1,022 selections. Seven sample PDFs checked with pdftotext, pdfinfo and pypdf; client emails at 600/375/320 px, also without styles and in an Outlook simulation.
- **No prices:** 129 checks. The page source (shortcode, config JSON, form), `calculator.js`, `calculator.css` and the plugin's public `readme.txt` carry no amount, also with a filter that adds prices and one that writes them into every label and description. The step 2, 3 and 4 texts. The browser's "Your package" lines equal the server's for all 76,760 selections.
- **UI:** 965 Playwright checks on the real shortcode plus the page's form, at 1440, 1280, 1024, 850, 768, 560, 390, 375, 360 and 320 px. No amount in the text or the DOM on steps 1-5, after errors, a failed submission, in the editor, without JavaScript and after "Start again". On the result: the total clear and in view on a 390 x 844 phone; the service rows blurred, `aria-hidden` and with placeholders; the caption when the email was and was not sent; no real per-service amount anywhere in the result outside the total, also when a server sends line amounts; the caption near the top of the rows, not clipped, and with nine services in view with the total on 390 x 844 and 360 x 780 phones; every step 2 option in full in the closed select from 320 to 440 px; no horizontal scroll down to 320 px. On desktop the steps card and the main card stay level.
- **End to end:** 226 checks. A local server emulates the Elementor Pro submission: the browser sends the figure fields empty, and Zoho, the team email, the client email and the PDF still get the server's figures, also without the `actions_before` hook. The response to the page has the total as its only amount; the client email, the PDF, the Zoho Description and the team email have the full breakdown and the 1.2.0 wording. Also tampering, validation, rate limits, and a Zoho failure with and without the client email. Each run keeps its state in its own folder, so two runs can overlap.
- **Mutation checks (1.2.0, run by hand):** putting the line amounts back into `LP_Calc_Elementor::response_data()` fails the PHP (10), UI (1) and end-to-end (6) checks; using the priced quote details there fails 3 PHP checks; showing a server-sent line amount on the page fails 4 UI checks; removing the blur fails 15 UI checks. Review fixes: without the old Corporate Tax keys in the filter's config, 3 PHP checks fail; with the 1.1.0 wording back in the template's Corporate Tax description, 2 PHP checks fail; without the phone select rules, 2 UI checks fail; clipping the caption again fails 15 UI checks; centring it on the rows again fails 17 UI checks.

The tests emulate Elementor Pro and the Zoho add-on; one real submission on the draft (go-live step 3) is still needed.

## Previews (`previews/`)

From the test harness with the site's fonts and colours.

- `calculator-desktop-1440.png`: step 4 (services) on desktop, without prices.
- `calculator-phone-390-details.png`: step 5 on a phone: "Your package" and the form.
- `calculator-result-1440.png`: the result after sending, where the price first shows: the total, and the services blurred under it.
- `client-email-600.png`: the client email.
- `team-email-640.png`: the team email, made by `page/preview.py`: sample contact details and the Excel example priced by the plugin (`LP_Calc_Pricing::summary_text()`), so it shows the 1.2.0 wording ("Annual transactions: Up to 1,000", "- Corporate Tax filing: AED 1,500", AED 6,500).
- `sample-quotation.pdf`: the PDF attached to the client email (the Excel example, AED 6,500).
