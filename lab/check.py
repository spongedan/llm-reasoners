"""Run with system Python, Playwright and Chromium."""
from shutil import which
from playwright.sync_api import sync_playwright
from build import out

def luminance(hex_color):
    channels = [x / 255 for x in bytes.fromhex(hex_color.lstrip('#'))]
    linear = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in channels]
    return sum(a * b for a, b in zip(linear, (.2126, .7152, .0722)))


def check_contrast(page):
    colors = page.evaluate("""() => Object.fromEntries(
      ['paper','wash','blue','ink','olive','rust','buff'].map(name =>
        [name, getComputedStyle(document.documentElement).getPropertyValue('--'+name).trim()]))""")
    for bg in ('paper', 'wash', 'buff'):
        for fg in ('ink', 'blue', 'olive', 'rust'):
            if (fg, bg) == ('rust', 'buff'):
                continue  # Not a text pair in the design.
            ratio = (luminance(colors[bg]) + .05) / (luminance(colors[fg]) + .05)
            assert ratio >= 4.5, (fg, bg, ratio)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=which('chromium'))
    for width in [1440, 390]:
        page = browser.new_page(viewport={'width':width, 'height':950})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(2000)
        page.set_content(out.read_text())
        check_contrast(page)
        page.screenshot(path=f'/tmp/lab{width}.png')
        assert not errors, errors
        def click(selector):
            page.locator(selector).first.click()
            assert not errors, errors
        def expect(text):
            assert text in page.locator('body').inner_text(), text
        expect('46.93%')
        page.locator("input").scroll_into_view_if_needed()
        slider = page.locator("input").bounding_box()
        page.mouse.move(slider["x"]+slider["width"]/2,slider["y"]+slider["height"]/2)
        page.mouse.down()
        page.mouse.move(slider["x"]+2,slider["y"]+slider["height"]/2,steps=6)
        page.mouse.up()
        expect("0.2")
        page.locator("select").select_option("1")
        expect("Once")
        page.locator("select").select_option("0")
        page.locator('input').press('Home')
        assert '46.93%' not in page.locator('body').inner_text()
        click('.row')
        expect('␣Paris')
        for stage in range(2, 8):
            click('footer button:last-child')
            if stage < 4:
                for _ in range(5):
                    click('.primary.wide')
                expect('5 / 5')
                click('.wide:last-child')
                expect('4 / 5')
            elif stage == 4:
                page.get_by_text("23 顆",exact=True).click()
                expect("再試一次")
                for n in [24,21,7]:
                    page.get_by_text(f'{n} 顆', exact=True).click()
                expect('完成！')
            elif stage == 6:
                click('.wide:last-child')
                expect('50 次')
            else:
                for _ in range(4):
                    click('.branch button')
                expect('終點')
                if stage == 7:
                    expect('命中目標')
            assert page.evaluate('document.body.scrollWidth<=innerWidth'), stage
            assert not errors, errors
        assert '7 / 7' in page.locator('.progress').text_content()
        page.close()
        print(width, 'Verified')
    browser.close()
