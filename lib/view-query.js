import { getViewProperty, VALUELESS_OPERATORS } from "@/lib/admin-properties";
import { inMonth, matchingSearch, selectReleases } from "@/lib/release-schedule";
import { fieldToViewProperty, loadFields } from "@/lib/schema-fields";

// Static catalog first, then any field that is only on the schedule's own list.
async function resolveProperty(key) {
  const known = getViewProperty(key);

  if (known) {
    return known;
  }

  const field = (await loadFields().catch(() => [])).find((row) => row.column_name === key);

  return field ? fieldToViewProperty(field) : null;
}

// Translates a saved view's configuration (filters with AND/OR, multi-sorts)
// into a query against the release schedule. Views are presentation only —
// this module never writes.

const DEFAULT_PAGE_SIZE = 50;
// The database returns no more than this at once.
const MAX_PAGE_SIZE = 1000;

function sanitizeLogicValue(value) {
  // Values embedded in or() logic strings: strip characters that would break
  // the PostgREST grammar, then quote.
  return `"${String(value).replace(/["\\,()]/g, " ").trim()}"`;
}

function sanitizePattern(value) {
  return value.replace(/["\\,()*]/g, " ").trim();
}

// Returns a PostgREST logic-string condition for one rule, or null if invalid.
// An empty field is null, except in lists, which are {}. "Is not" and "does not
// contain" include releases where the field is empty.
function ruleToCondition(rule, property) {
  if (!property || !rule.op) {
    return null;
  }

  const { key, type } = property;
  const value = String(rule.value ?? "").trim();

  if (!VALUELESS_OPERATORS.has(rule.op) && !value) {
    return null;
  }

  switch (rule.op) {
    case "contains":
      return type === "multiselect"
        ? `${key}.cs.{${sanitizeLogicValue(value)}}`
        : `${key}.ilike.*${sanitizePattern(value)}*`;
    case "not_contains":
      return type === "multiselect"
        ? `${key}.not.cs.{${sanitizeLogicValue(value)}}`
        : `or(${key}.is.null,${key}.not.ilike.*${sanitizePattern(value)}*)`;
    case "is":
      return `${key}.eq.${sanitizeLogicValue(value)}`;
    case "is_not":
      return `or(${key}.is.null,${key}.neq.${sanitizeLogicValue(value)})`;
    case "is_empty":
      if (type === "multiselect") {
        return `${key}.eq.{}`;
      }
      return type === "text" ? `or(${key}.is.null,${key}.eq."")` : `${key}.is.null`;
    case "is_not_empty":
      if (type === "multiselect") {
        return `${key}.neq.{}`;
      }
      return type === "text" ? `and(${key}.not.is.null,${key}.neq."")` : `${key}.not.is.null`;
    case "is_checked":
      return `${key}.is.true`;
    case "is_unchecked":
      return `${key}.is.false`;
    case "is_before":
      return `${key}.lt.${sanitizeLogicValue(value)}`;
    case "is_after":
      return `${key}.gt.${sanitizeLogicValue(value)}`;
    case "is_on_or_before":
      return `${key}.lte.${sanitizeLogicValue(value)}`;
    case "is_on_or_after":
      return `${key}.gte.${sanitizeLogicValue(value)}`;
    default:
      return null;
  }
}

export async function queryReleases({
  config = {},
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  q = "",
  month = "",
  monthProperty = "release_date"
} = {}) {
  let query = selectReleases({ count: "exact" });
  const rules = Array.isArray(config?.filters?.rules) ? config.filters.rules : [];
  const conditions = [];

  for (const rule of rules) {
    const condition = ruleToCondition(rule, await resolveProperty(rule?.property));

    if (condition) {
      conditions.push(condition);
    }
  }

  if (conditions.length) {
    if (config.filters.combinator === "or") {
      query = query.or(conditions.join(","));
    } else {
      for (const condition of conditions) {
        // Chained .or() calls are ANDed together, so wrapping each condition
        // keeps nested or()/and() conditions working under the AND combinator.
        query = query.or(condition);
      }
    }
  }

  if (month) {
    const property = (await resolveProperty(monthProperty)) || getViewProperty("release_date");

    query = inMonth(query, property.key, month);
  }

  query = matchingSearch(query, q);

  const sorts = Array.isArray(config?.sorts) && config.sorts.length
    ? config.sorts
    : [{ property: "release_date", dir: "desc" }];

  for (const sort of sorts) {
    const property = await resolveProperty(sort?.property);

    if (!property) {
      continue;
    }

    query = query.order(property.key, {
      ascending: sort.dir === "asc",
      nullsFirst: false
    });
  }

  const effectivePageSize = Math.min(Math.max(1, Number(pageSize) || DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);
  const pageNumber = Math.max(1, Number(page) || 1);
  const from = (pageNumber - 1) * effectivePageSize;

  // The id settles ties, so a release can't show on two pages.
  const { data, error, count } = await query
    .order("id")
    .range(from, from + effectivePageSize - 1);

  if (error) {
    throw new Error(error.message);
  }

  return {
    rows: data || [],
    total: count || 0,
    page: pageNumber,
    pageSize: effectivePageSize
  };
}
