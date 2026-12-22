// Keep the existing WhatsApp profile for every deployment except this isolated
// review branch. Production remains subject to release-profile.mjs guards.
const pjReview=process.env.VERCEL_ENV==='preview'&&
  process.env.VERCEL_GIT_COMMIT_REF==='codex/pagbank-pj-homolog-20261222';
process.env.VILLE_RELEASE_PROFILE=pjReview?'checkout-development':'whatsapp';
if(pjReview)process.env.VILLE_PJ_CHECKOUT_PREVIEW='true';
await import('./build-finance-preview.mjs');
