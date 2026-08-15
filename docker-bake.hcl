variable "IMAGE_TAG" {
  default = "main"
}

variable "IMAGE_SHA" {
  default = "local"
}

variable "SOURCE_REVISION" {
  default = "local"
}

target "_common" {
  context    = "."
  dockerfile = "Dockerfile"
  platforms = ["linux/amd64"]

  args = {
    BUN_IMAGE_TAG = "canary@sha256:c5a71eb0366bcc940e0542afe613e63badab21d000c31dda58f5ce52aeddf0ad"
    VITE_API_URL  = "https://api.sijaku.web.id"
    VITE_WS_URL   = "https://api.sijaku.web.id"
    WEB_PUBLIC_URL = "https://app.sijaku.web.id"
  }

  labels = {
    "org.opencontainers.image.source"   = "https://github.com/adenafil/sijaku"
    "org.opencontainers.image.revision" = SOURCE_REVISION
  }
}

target "api" {
  inherits = ["_common"]
  target   = "api"
  tags = [
    "ghcr.io/adenafil/sijaku-api:${IMAGE_TAG}",
    "ghcr.io/adenafil/sijaku-api:${IMAGE_SHA}",
  ]
}

target "web" {
  inherits = ["_common"]
  target   = "web"
  tags = [
    "ghcr.io/adenafil/sijaku-web:${IMAGE_TAG}",
    "ghcr.io/adenafil/sijaku-web:${IMAGE_SHA}",
  ]
}

target "worker" {
  inherits = ["_common"]
  target   = "worker"
  tags = [
    "ghcr.io/adenafil/sijaku-worker:${IMAGE_TAG}",
    "ghcr.io/adenafil/sijaku-worker:${IMAGE_SHA}",
  ]
}

target "migrate" {
  inherits = ["_common"]
  target   = "migrate"
  tags = [
    "ghcr.io/adenafil/sijaku-migrate:${IMAGE_TAG}",
    "ghcr.io/adenafil/sijaku-migrate:${IMAGE_SHA}",
  ]
}

group "default" {
  targets = ["api", "web", "worker", "migrate"]
}
