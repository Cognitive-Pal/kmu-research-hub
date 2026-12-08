import { z } from "zod"

const n = (v: number | bigint) => Number(v).toLocaleString("en")

/**
 * Plain-English fallbacks for schema checks that carry no message of their own, so no
 * field ever shows Zod's technical wording. Imported once on the server and in the browser.
 */
z.config({
  customError: (issue) => {
    switch (issue.code) {
      case "invalid_type":
        return issue.input === undefined || issue.input === null
          ? "This field is required."
          : "Enter a valid value."
      case "too_small":
        if (issue.origin === "string")
          return Number(issue.minimum) <= 1
            ? "This field is required."
            : `Use at least ${n(issue.minimum)} characters.`
        if (issue.origin === "array" || issue.origin === "set")
          return `Add at least ${n(issue.minimum)}.`
        return `Enter ${n(issue.minimum)} or more.`
      case "too_big":
        if (issue.origin === "string")
          return `Use at most ${n(issue.maximum)} characters.`
        if (issue.origin === "array" || issue.origin === "set")
          return `Use at most ${n(issue.maximum)} items.`
        return `Enter ${n(issue.maximum)} or less.`
      case "invalid_format":
        if (issue.format === "email") return "Enter a valid email address."
        if (issue.format === "url") return "Enter a valid web address."
        return "Check the format of this field."
      case "invalid_value":
        return "Choose one of the options."
      default:
        return undefined
    }
  },
})
