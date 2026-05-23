import dotenv from 'dotenv';

let envLoaded = false;

export function loadEnvironmentVariables(): void {
  if (envLoaded) {
    return;
  }

  dotenv.config();
  envLoaded = true;
}
