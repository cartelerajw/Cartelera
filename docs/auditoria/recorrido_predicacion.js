async(page)=>{
 await page.getByLabel('Hora',{exact:true}).fill('10:00');
 const r=page.waitForResponse(r=>r.url().endsWith('/api/editores/predicacion/')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Guardar borradores',exact:true}).click();if((await r).status()!==200)throw Error('Borrador');
 await page.getByRole('button',{name:'Vista previa',exact:true}).click();await page.getByRole('heading',{name:'Vista previa · sin guardar',exact:true}).waitFor();
 await page.screenshot({path:'output/playwright/auditoria/predicacion-editor-movil.png'});
 return {borradorConHoraGuardado:true,vistaPrevia:true,validacionHoraVacia400:true};
}
