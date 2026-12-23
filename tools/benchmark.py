"""Five reproducible careers in the standalone HTML. Omit rendering and autosave in timed runs."""
import json, shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
def run(html, seeds):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which("chromium"))
        for seed in seeds:
            p=browser.new_page()
            p.route('http://localhost/',lambda r:r.fulfill(path=html))
            p.goto('http://localhost/')
            p.on('dialog',lambda d:d.accept())
            p.evaluate("""seed=>{
              let x=seed;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
              render=save=showResult=()=>{};
              fresh('career','2027-01-01',['Las Ventas','Real Maestranza de Caballería de Sevilla','Nimes','Jerez de la Frontera','Illescas','Sotillo de la Adrada'].map(n=>venue(n).id),10000000,seed);
            }""",seed)
            for i in range(5):
                row=p.evaluate((ROOT/'tools/benchmark.js').read_text(),i)
                print(json.dumps(dict(seed=seed,**row),ensure_ascii=False),flush=True)
            p.close()
        browser.close()
if __name__=='__main__':
    run(Path(sys.argv[1]).resolve(),list(map(int,sys.argv[2:])) or [17,73,907,2027,3051])
