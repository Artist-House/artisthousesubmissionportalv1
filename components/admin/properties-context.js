"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getViewProperty, VIEW_PROPERTIES } from "@/lib/admin-properties";

// Property catalog for the admin workspace: the static catalog with what the
// release schedule's own list says about each field (its choices, whether and
// how it's edited), plus any field that is only on that list, so new fields show
// up in views, filters, and sorts without a deploy.
const PropertiesContext = createContext({
  properties: VIEW_PROPERTIES,
  getProperty: (key) => getViewProperty(key)
});

export function PropertiesProvider({ children }) {
  const [fields, setFields] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch("/api/admin/schema");
        const body = await response.json();

        if (response.ok) {
          setFields(body.fields || []);
        }
      } catch {
        // The static catalog still works for reading.
      }
    })();
  }, []);

  const value = useMemo(() => {
    const map = new Map(VIEW_PROPERTIES.map((property) => [property.key, property]));

    for (const field of fields) {
      map.set(field.key, { ...field, ...map.get(field.key) });
    }

    return {
      properties: [...map.values()],
      getProperty: (key) => map.get(key) || null
    };
  }, [fields]);

  return <PropertiesContext.Provider value={value}>{children}</PropertiesContext.Provider>;
}

export function useProperties() {
  return useContext(PropertiesContext);
}
