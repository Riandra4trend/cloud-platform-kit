import { buildPlatformApp } from "../src/app/build-app";
import { loadEnvironments } from "../src/config/load";

buildPlatformApp(loadEnvironments(process.env)).app.synth();
