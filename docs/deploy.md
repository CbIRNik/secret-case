Staging/Production deploy strategy

Overview
- Build Docker image for commit and push to container registry (GHCR/ECR/GCR) with tag = git sha.
- Deploy to staging automatically on successful CI (image tag = sha). Run smoke e2e on staging.
- Promote to production via manual approval or GitHub release; deploy same image tag to prod cluster.

Kubernetes manifests
- manifests/k8s-deployment.yaml contains a basic Deployment + Service.

CI notes
- CI builds the image using the Docker multi-stage Dockerfile already present.
- Use workflows to run lint/typecheck/unit/e2e. The CI workflow is at .github/workflows/ci.yml.

Rollbacks
- Rollback by redeploying a previous image tag.

Secrets
- Store registry credentials, KUBECONFIG / kube credentials, and any env secrets in GitHub Secrets and use them in deploy jobs.
