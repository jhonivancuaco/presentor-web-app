# Presentor vs Detailer Feature Comparison

Generated from code inspection on 2026-03-27.

## Goal

This document compares the current `presentor-web-app` codebase with `detailer-web-app` from:

- `https://github.com/jhonivancuaco/detailer-web-app.git`

It highlights:

- features already present in `presentor-web-app`
- features that exist in `detailer-web-app` but do not exist yet in `presentor-web-app`
- features that are unique to `presentor-web-app`

## Features Already Present in Presentor

These are already implemented in `presentor-web-app`, and also exist in some form in `detailer-web-app`:

| Feature | Presentor | Detailer | Notes |
| --- | --- | --- | --- |
| Public landing page | Yes | Yes | Both apps have a homepage and download page. |
| Login page | Yes | Yes | Both support email/username sign-in. |
| Auth session profile endpoint | Yes | Yes | Both expose `/api/auth/me`. |
| Dashboard shell | Yes | Yes | Both have dashboard layout and overview pages. |
| Product management | Yes | Yes | Both can list, create, edit, and delete products. |
| Product detail page | Yes | Yes | Both provide a dedicated product detail screen. |
| Product media upload | Yes | Yes | Presentor uses `/api/uploads/product-media`; Detailer uses product media endpoints. |
| Hotspot editing on product media | Yes | Yes | Both support hotspot editing on media assets. |
| User management | Yes | Yes | Both have dashboard users page and `/api/users` endpoints. |
| Login/session logs | Yes | Yes | Both have dashboard log pages and `/api/login-events`. |
| Reports/analytics | Yes | Yes | Both include reporting dashboards with charts. |
| Settings page | Yes | Yes | Both have dashboard settings pages, though scope differs. |

## Features Presentor Already Has That Are Not in Detailer

These appear to be present in `presentor-web-app` but not in the inspected `detailer-web-app` repo:

| Feature | Notes |
| --- | --- |
| Self-service registration | Presentor has `/register` and `/api/auth/signup`; Detailer does not expose a public signup flow. |
| Multi-company onboarding | Presentor creates company data during signup. |
| Company selection for developer access | Presentor has `/api/auth/select-company` and a company picker flow. |
| Company management endpoints | Presentor includes `/api/companies` and `/api/companies/me`. |
| Company branding settings | Presentor supports company logo upload and theme color configuration. |
| Staff-specific endpoint | Presentor has `/api/users/staff`. |
| Terms page | Presentor includes `/terms`; Detailer repo inspection did not show an equivalent page. |
| Dedicated logo upload endpoint | Presentor includes `/api/uploads/logo`. |
| Multi-tenant positioning | Presentor code and UI are built around company-scoped access and branding. |

## Features in Detailer That Do Not Exist Yet in Presentor

These features were found in `detailer-web-app` and do not appear in the current `presentor-web-app` codebase:

| Missing Feature | Detailer Evidence | Impact |
| --- | --- | --- |
| Logout endpoint | `/api/auth/logout` | Presentor appears to rely on client/session handling without a dedicated logout route. |
| Refresh token/session refresh endpoint | `/api/auth/refresh` | Missing token/session refresh flow. |
| Change password flow | `/api/auth/change-password` and dashboard settings UI | Presentor settings focus on company branding, not password management. |
| API access control toggle | `/api/settings/api-access` | No equivalent global API login-requirement setting in Presentor. |
| Activity logs API | `/api/activity-logs` | Presentor has login logs, but not the broader activity log API. |
| User-specific activity logs | `/api/users/[id]/activity-logs` | Missing per-user activity history. |
| Doctors management | `/api/doctors` | No doctors module in Presentor. |
| Appointments management | `/api/appointments` | No appointments module in Presentor. |
| Mobile config endpoint | `/api/mobile-config` | No mobile app configuration endpoint in Presentor. |
| PWA web app hosting | `/pwa/[[...slug]]` and separate `pwa/` app | Presentor has no embedded PWA bundle. |
| Capacitor app route/proxy | `/app-capacitor/[[...segments]]` | No Capacitor/mobile shell routing in Presentor. |
| PDF conversion pipeline | `/api/convert-pdf`, `/api/conversion/worker` | Presentor has uploads, but no server-side PDF conversion workflow. |
| PPT conversion pipeline | `/api/convert-ppt`, related config files | No PowerPoint conversion flow in Presentor. |
| Static uploads proxy route | `/uploads/[...segments]` | Presentor does not expose the same uploads-serving route. |
| Product media append endpoint | `/api/products/[id]/media` | Presentor uploads product media through a different centralized upload route. |
| Product media replace endpoint | `/api/products/[id]/media/replace` | No dedicated replace endpoint found in Presentor. |
| Product media thumbnail generation endpoint | `/api/products/[id]/media/thumbnail` | No equivalent thumbnail route found in Presentor. |
| Download/export tooling in reports | CSV and Excel export in detailer reports/logins pages | Presentor reporting pages do not currently expose export actions. |
| More detailed engagement analytics | `/api/reports/engagement-summary`, `/api/reports/sessions-daily` | Presentor has overview reporting, but not these specialized analytics endpoints. |
| Privacy policy route naming parity | Detailer uses `/privacy-policy` | Presentor uses `/privacy`; functionally similar but route does not match. |

## Partial Matches / Scope Differences

These are similar features, but Presentor is not yet at parity with Detailer:

| Area | Presentor Status | Detailer Status |
| --- | --- | --- |
| Settings | Company branding/settings only | Password management plus API access control |
| Reports | Overview charts and breakdowns | Richer engagement reports, exports, and deeper filters |
| Logins | Session grouping and charts | Session/activity analysis with export features |
| Product media | Uploads and hotspots are supported | Adds conversion flows, thumbnail handling, replace/update endpoints |
| Product detail route | Uses product ID | Uses slug-based route |

## High-Level Summary

`presentor-web-app` already covers the main admin foundation:

- authentication
- dashboard
- products
- users
- reporting
- login logs
- uploads
- hotspot editing
- company branding

The biggest feature gaps compared to `detailer-web-app` are:

- mobile/PWA delivery
- PDF/PPT conversion pipeline
- doctors and appointments modules
- broader activity logging
- password change and logout/refresh auth flows
- advanced report export and analytics
- product media replace/thumbnail specialized endpoints

## Recommended Next Backlog If You Want Feature Parity

1. Add missing auth/account flows: logout, refresh, change password.
2. Add report exports and richer analytics endpoints.
3. Add activity log endpoints, especially per-user logs.
4. Add product media parity endpoints for replace and thumbnail handling.
5. Add PDF/PPT conversion pipeline if presentation-file ingestion is required.
6. Add PWA/mobile config routes only if Presentor also needs a mobile client.
7. Add doctors/appointments only if that domain is relevant to this app.

## Assumptions

- This comparison is based on route files, dashboard pages, and key UI/API implementations inspected in both repositories.
- "Does not exist" means no direct equivalent was found during inspection; some behavior may still exist under a different internal implementation.
- Route-name differences alone were not treated as missing unless the underlying capability also appeared absent.
