import { expect, test } from "@playwright/test"

test("keyboard focus remains inside full-width controls at a scroll boundary", async ({ page }) => {
  await page.goto("/tests/fixtures/focus-controls.html")

  for (const name of ["Menge", "Notizen", "Kategorie"]) {
    await page.keyboard.press("Tab")
    const control = page.getByLabel(name)
    await expect(control).toBeFocused()

    const focus = await control.evaluate((element) => {
      const style = getComputedStyle(element)
      const colorProbe = document.createElement("span")
      colorProbe.style.color = "var(--color-ring)"
      element.parentElement!.appendChild(colorProbe)
      const color = getComputedStyle(colorProbe).color
      colorProbe.remove()
      return { shadow: style.boxShadow, color }
    })
    expect(focus.shadow).toContain(`${focus.color} 0px 0px 0px 2px inset`)
  }
})

test("keyboard focus remains visible in forced colors", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" })
  await page.goto("/tests/fixtures/focus-controls.html")

  for (const name of ["Menge", "Notizen", "Kategorie"]) {
    await page.keyboard.press("Tab")
    const control = page.getByLabel(name)
    await expect(control).toBeFocused()
    const outline = await control.evaluate((element) => {
      const style = getComputedStyle(element)
      return { style: style.outlineStyle, width: style.outlineWidth, offset: style.outlineOffset }
    })
    expect(outline).toEqual({ style: "solid", width: "2px", offset: "-2px" })
  }
})
