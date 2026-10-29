// Decides whether a new release submission is the full-metadata follow-up to a
// release the team already scheduled, so it can fill in that Notion page
// instead of creating a duplicate. Matching is deliberately conservative: a
// wrong match silently overwrites a different product, while a miss only
// leaves a duplicate (the old behaviour).
//
// One release legitimately has several pages, one per Product Version (Main,
// Clean Version, Single Track Only, ...). The public form only ever produces
// the Main product, so only Main (or unset) pages are eligible.

export const MAIN_PRODUCT_VERSION = "All DSPs (Main)";

// Late submissions for releases that already came out still enhance their page.
export const PLACEHOLDER_LOOKBACK_DAYS = 60;

const ARTIST_SEPARATORS = /\s*(?:,|&|\/|;|\+|\bx\b|\bfeat\.?|\bft\.?|\bfeaturing\b|\bwith\b)\s*/i;

export function normalizeText(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// Featured-artist credits move around between a placeholder and the final
// title ("Blur" vs "Blur (feat. X)"), but version words like "Remix" or
// "Sped Up" mark a different product and must stay significant.
function stripFeatureCredits(value) {
  return String(value || "")
    .replace(/[([]\s*(?:feat\.?|ft\.?|featuring|with)\s[^)\]]*[)\]]/gi, " ")
    .replace(/\s(?:feat\.?|ft\.?|featuring)\s.*$/i, " ");
}

// A trailing format word is how the team labels the project ("Odyssey EP"),
// not a different product.
const TRAILING_FORMAT_WORD = /\s+(?:ep|lp|album|single|mixtape)$/;

export function productKey(title, releaseVersion = "") {
  const base = normalizeText(stripFeatureCredits(title)).replace(TRAILING_FORMAT_WORD, "");
  return normalizeText(`${base} ${stripFeatureCredits(releaseVersion)}`);
}

function artistNames(value) {
  const names = new Set();
  const full = normalizeText(value);

  if (full) {
    names.add(full);
  }

  for (const part of String(value || "").split(ARTIST_SEPARATORS)) {
    const name = normalizeText(part);

    if (name) {
      names.add(name);
    }
  }

  return names;
}

export function artistsMatch(left, right) {
  const leftNames = artistNames(left);

  for (const name of artistNames(right)) {
    if (leftNames.has(name)) {
      return true;
    }
  }

  return false;
}

function shiftDate(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function lookbackDate(today) {
  return shiftDate(today, -PLACEHOLDER_LOOKBACK_DAYS);
}

// A page may be enhanced only if no other partner owns it: no submitter yet
// (entered by staff), an Artist House address, or the submitter themselves.
export function isClaimable(candidate, { sessionEmail = "", internalDomain = "", today }) {
  if (candidate.archived || candidate.kind === "video") {
    return false;
  }

  // A release row the publishing team tagged "Publishing" is still a
  // placeholder; a page holding publishing-form data is a publishing submission.
  if (candidate.kind === "publishing" && candidate.publishingData) {
    return false;
  }

  if (candidate.productVersions.length && !candidate.productVersions.includes(MAIN_PRODUCT_VERSION)) {
    return false;
  }

  const owner = String(candidate.submitterEmail || "").trim().toLowerCase();
  const self = String(sessionEmail || "").trim().toLowerCase();

  if (owner && owner !== self && !(internalDomain && owner.endsWith(internalDomain))) {
    return false;
  }

  return !candidate.releaseDate || candidate.releaseDate >= lookbackDate(today);
}

function typesCompatible(candidate, submission) {
  return !candidate.releaseType || !submission.releaseType || candidate.releaseType === submission.releaseType;
}

// "blur" vs "blur sped up": the same song in another version, i.e. a different
// product that may share a release day with the original.
function isVersionOf(leftKey, rightKey) {
  if (!leftKey || !rightKey || leftKey === rightKey) {
    return false;
  }

  return ` ${leftKey} `.includes(` ${rightKey} `) || ` ${rightKey} `.includes(` ${leftKey} `);
}

function dayDistance(left, right) {
  if (!left || !right) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.abs(Date.parse(left) - Date.parse(right)) / 86400000;
}

// Returns { candidate, reason } or null.
//   reason "title": same artist and same product (title + release version).
//   reason "date":  same artist and same release date, where that is the
//                   artist's only open page on the date and it is still a bare
//                   placeholder -- covers placeholders saved under a working title.
export function pickPlaceholderMatch(candidates, submission, options) {
  const open = candidates.filter(
    (candidate) =>
      isClaimable(candidate, options) &&
      artistsMatch(candidate.artist, submission.mainArtists) &&
      typesCompatible(candidate, submission)
  );

  const submissionKey = productKey(submission.title, submission.releaseVersion);

  if (submissionKey) {
    const sameProduct = open.filter(
      (candidate) => productKey(candidate.title, candidate.releaseVersion) === submissionKey
    );

    if (sameProduct.length) {
      sameProduct.sort(
        (left, right) =>
          dayDistance(left.releaseDate, submission.releaseDate) -
            dayDistance(right.releaseDate, submission.releaseDate) ||
          String(left.createdTime).localeCompare(String(right.createdTime))
      );

      return { candidate: sameProduct[0], reason: "title" };
    }
  }

  if (submission.releaseDate) {
    const sameDay = open.filter((candidate) => candidate.releaseDate === submission.releaseDate);
    const [only] = sameDay;

    if (
      sameDay.length === 1 &&
      only.sparse &&
      !isVersionOf(productKey(only.title, only.releaseVersion), submissionKey)
    ) {
      return { candidate: only, reason: "date" };
    }
  }

  return null;
}
