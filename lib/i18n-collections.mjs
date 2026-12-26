export function localizeCollectionError(t, error) {
  const key = error?.code ? `collections.error.${error.code}` : null;
  const translated = key ? t(key) : "";
  return translated && translated !== key ? translated : error?.message || t("collections.error.COLLECTION_UNAVAILABLE");
}
