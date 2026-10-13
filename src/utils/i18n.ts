import { requestContext } from "@fastify/request-context"
import i18next, { type TOptions } from "i18next"
import de from "$i18n/de"
import en, { type Translations } from "$i18n/en"
import it from "$i18n/it"
import ro from "$i18n/ro"

// Same locales as the frontend, which sends the one in use as Accept-Language
export const LOCALES = ["en", "it", "de", "ro"] as const
export type Locale = typeof LOCALES[number]
export const DEFAULT_LOCALE: Locale = "en"

declare module "@fastify/request-context" {
  interface RequestContextData {
    locale: Locale
  }
}

void i18next.init({
  lng: DEFAULT_LOCALE,
  fallbackLng: DEFAULT_LOCALE,
  supportedLngs: LOCALES,
  resources: {
    en: { translation: en },
    it: { translation: it },
    de: { translation: de },
    ro: { translation: ro },
  },
  // the output goes through react-email, which escapes it
  interpolation: { escapeValue: false },
})

/** The first supported language of an Accept-Language header, `DEFAULT_LOCALE` otherwise. */
export const parseAcceptLanguage = (header: string | undefined): Locale => {
  const preferred = header?.split(",")[0]?.split(";")[0]?.trim().slice(0, 2).toLowerCase()
  return LOCALES.find(locale => locale === preferred) ?? DEFAULT_LOCALE
}

type FlatKeys<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends object ? FlatKeys<T[K], `${Prefix}${K}.`> : `${Prefix}${K}`
}[keyof T & string]

export type TKeyPath = FlatKeys<Translations>

/** Translates into the current request's locale (from its Accept-Language), unless `lng` says otherwise. */
export const t = (key: TKeyPath, options?: TOptions): string =>
  i18next.t(key, { lng: requestContext.get("locale") ?? DEFAULT_LOCALE, ...options })
