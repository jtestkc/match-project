#!/bin/bash
# Mobile release deploy: assembles a minified+shrunk release APK, uploads it to
# the S3 key the website actually serves, and invalidates the CloudFront cache.
#
# The website's download page hard-codes the public URL
#   https://<cloudfront-domain>/apk/beat-match-release.apk  (packages/frontend/src/app/download/page.tsx)
# which CloudFront serves from the `frontend` S3 bucket
#   s3://beat-match-frontend-485153814294/apk/beat-match-release.apk
# (origin: S3-beat-match-frontend-485153814294 via the cloudfront OAI).
#
# Prereqs: `aws` CLI v2 (authenticated with PutObject on the frontend bucket
# and cloudfront:CreateInvalidation). The release keystore is provided via the
# android.release.* gradle properties (see android/app/build.gradle); without a
# production keystore the build falls back to the debug key (build-only,
# NOT shippable — supply the real keystore for any public release).
#
# Environment:
#   AWS_S3_BUCKET            = beat-match-frontend-485153814294
#   AWS_CF_DISTRIBUTION_ID   = EFRNPIXP0E2HW  (d1dbep2flte1d0.cloudfront.net)
#   AWS_CF_PATH_PATTERN (optional) invalidation path(s); defaults to the APK key.
#   ANDROID_RELEASE_KEYSTORE / _PASSWORD / KEY_ALIAS / KEY_PASSWORD (production)
#
# Usage: ./scripts/deploy-mobile-release.sh   (version auto-derived from date)
set -euo pipefail

VERSION_CODE="${1:-$(date +%Y%m%d%H%M%S)}"
APK_KEY="apk/beat-match-release.apk"

cd "$(dirname "$0")/.."

echo "==> Building release APK (minified + shrunk), version ${VERSION_CODE}"
cd packages/mobile/android
./gradlew assembleRelease \
  -Pandroid.enableProguardInReleaseBuilds=true \
  -Pandroid.enableShrinkResourcesInReleaseBuilds=true
cd "$(dirname "$0")/.."

APK="$(find packages/mobile/android/app/build/outputs/apk/release -name 'app-release.apk' | head -n1)"
if [ -z "${APK:-}" ]; then
  echo "ERROR: no release APK found under app/build/outputs/apk/release" >&2
  exit 1
fi

echo "==> Uploading ${APK} -> s3://${AWS_S3_BUCKET}/${APK_KEY}"
aws s3 cp "$APK" "s3://${AWS_S3_BUCKET}/${APK_KEY}" \
  --content-type "application/vnd.android.package-archive" \
  --cache-control "no-cache, max-age=0"

echo "==> Invalidating CloudFront distribution ${AWS_CF_DISTRIBUTION_ID} (path /${APK_KEY})"
aws cloudfront create-invalidation \
  --distribution-id "${AWS_CF_DISTRIBUTION_ID}" \
  --paths "/${APK_KEY}"

echo "DEPLOYED ${APK} -> s3://${AWS_S3_BUCKET}/${APK_KEY} (version ${VERSION_CODE})"
echo "Download URL: https://d1dbep2flte1d0.cloudfront.net/${APK_KEY}"
