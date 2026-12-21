// Both the offline controls and the team's swappable controls must pass the same journeys.
export function controls(phone) {
 const actionButton=phone.locator('button[data-slot=button]:visible,[data-slot=button] .up-action:visible')
 const dialog=phone.locator('.ux-mask [role=alertdialog], [data-slot=dialog] dialog[open], [data-slot=dialog] .up-inline')
 const confirm=()=>dialog.locator('[data-qa=confirm], .up-decide .up-action').click()
 const cancel=()=>dialog.locator('[data-qa=back], .up-decide button:first-child').click()
 async function tab(i) {
  const nav=phone.locator('[data-slot=nav]:visible')
  const trigger=nav.locator('.up-trigger')
  if(await trigger.count()) await trigger.click()
  await nav.locator(':scope.ux-tabs > button, nav > button').nth(i).click()
 }
 return {actionButton,dialog,confirm,cancel,tab,action:()=>actionButton.click()}
}
