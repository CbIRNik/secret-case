# Secret Case Spec

## Public Routes

- `/` home landing with a single hero CTA to the case builder
- `/catalog` public catalog for browsing products and adding them to a case
- `/spin/compose` authenticated case builder and spin flow
- `/profile` authenticated profile and wallet topup screen
- `/profile/history` authenticated spin history
- `/profile/history-details/:id` authenticated spin detail screen
- `/profile/notifications` authenticated notifications screen
- `/gifts/redeem` authenticated gift code redeem screen
- `/group-draws` authenticated group draws list
- `/group-draws/:id` authenticated group draw detail and join flow

## Seller And Moderation

- `/seller/catalog` seller catalog management
- `/issuer/gifts` seller gift code issuing
- `/moderation/catalog` moderator review queue for catalog changes

## Admin

- `/admin` entrypoint that redirects into the dedicated React admin panel
- `/admin/dashboard` bridge route into the admin panel
- `/admin/experiments` bridge route into the AB/admin panel
- `/admin/users` bridge route into the admin panel
- `/admin/config` bridge route into the admin panel
- `/admin/audit` bridge route into the admin panel
- `/admin/anti-fraud` bridge route into the admin panel
- `/admin/settings` bridge route into the admin panel
- `/admin/` static React admin application bundled into the admin deployment

## Backend Surface

- `GET /api/health` health and dependency status
- `GET /api/v1/ab/flags` AB flag resolution for frontend runtime
- `POST /api/ab/:service/:method` relay path into the external AB platform
- `/api/v1/auth/*` auth session and provider endpoints
- `/api/v1/catalog/*` catalog, seller, WB sync, and moderation endpoints
- `/api/v1/spins/*` quote and execute endpoints for case spins
- `/api/v1/wallet/*` wallet, ledger, and topup lifecycle
- `/api/v1/payments*` payment callbacks and manual test/payment commit paths
- `/api/v1/notifications/*` notifications read models and actions
- `/api/v1/group-draws/*` group draw lifecycle
- `/api/v1/admin/*` admin read/write API consumed by the React admin panel

## Deployment Shape

- Main Nuxt app serves the user-facing UI and admin bridge routes
- Dedicated admin deployment serves the React admin shell at `/admin`
- Elysia backend handles the production API under `/api/*`
- Kubernetes manifests live under `infra/k8s/base`
- External AB platform is optional but supported through the relay and flags contract
