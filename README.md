# DPDP Consent Management (Angular)

Admin UI for the DPDP Consent Management API.

## API configuration

Edit `src/environments/environment.ts`:

```typescript
export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:8008',  // your FastAPI backend (see API flow guide)
};
```

Production builds use `environment.prod.ts` (see `angular.json` `fileReplacements`).

### Auth flow

1. Ensure the backend is running and bootstrapped (`POST /api/v1/auth/bootstrap` once).
2. Open `/login` and sign in (`POST /api/v1/auth/token` with `grant_type: password`).
3. Bearer tokens are attached automatically; 401 responses trigger refresh.

### HTTP services

All OpenAPI endpoints are wrapped under `src/app/core/services/` (`FormService`, `ConsentService`, `AuthService`, etc.). UI state is loaded via `ConsentDataService`, which maps API responses to view models.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
