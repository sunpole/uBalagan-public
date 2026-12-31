"""Regenerate the readable, illustrated recipe trees from the canonical JSON."""
import json
import html
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / "data/relics.json").read_text(encoding="utf-8"))
nodes = {x["name"]: x for x in data["items"] + data["regular_items"] + data["base_items"]}
def icon(uri, name, w=36, h=27):
    return f'<img src="{html.escape(uri, quote=True)}" alt="{html.escape(name, quote=True)}" width="{w}" height="{h}" />'
coin = icon(data["gold_icon_url"], "золота", 16, 16)
def money(n): return f"{n:,}".replace(",", " ")
def tree(name, level=0, stack=()):
    assert name not in stack, f"Cycle: {name}"
    item = nodes[name]
    indent = "    " * level
    cost = f' — {money(item["total_gold"])} {coin}' if item.get("total_gold") is not None else " — цена не подтверждена"
    lines = [f'{indent}- {icon(item["image_url"], name)} **{name}**{cost}']
    alternatives = item.get("alternatives", [])
    for i, parts in enumerate(alternatives):
        step = 2 if len(alternatives) > 1 else 1
        if step == 2: lines.append(f"{indent}    - Вариант {i+1}")
        for part in parts: lines.extend(tree(part, level + step, stack + (name,)))
        if item.get("recipe_gold", 0) > 0:
            recipe_indent = "    " * (level + step)
            derived = " (вычислено)" if item.get("recipe_gold_status") == "derived" else ""
            lines.append(f'{recipe_indent}- {icon(data["recipe_icon_url"], "Рецепт")} Рецепт ({name}) — {money(item["recipe_gold"])} {coin}{derived}')
    return lines

out = ["# Рецепты Балагана безумия", "",
    "[Интерактивный каталог](https://sunpole.github.io/uBalagan-public/) · [Официальное событие Valve](https://www.dota2.com/cosmicchaos?l=russian) · [Источники и проверка](sources.md) · [Характеристики и эффекты](item-descriptions.md)", "",
    "25 реликвий, 8 заготовок и 2 дополнительные записи вне обычных пулов героев. Деревья раскрыты до базовых покупок. Варианты не суммируются. Цена — без скидок; рецепт — доплата. Иконки — внешние ссылки на арт Valve.", ""]
for kind, label in (("relic","Реликвии"),("component","Заготовки"),("extra","Дополнительные предметы (вне обычных пулов)")):
    out += ["## "+label, ""]
    for n in (x for x in data["items"] if x["kind"] == kind):
        out += ["### "+n["name"], "", n.get("effect_ru", ""), "", *tree(n["name"]), ""]
if data.get("price_discrepancies"):
    out += ["## Расхождения цен", "", "| Предмет | Вариант | Указанная цена | Сумма компонентов |", "|---|---:|---:|---:|"]
    out += [f'| {x["name"]} | {x["variant"]} | {x["total"]} | {x["sum"]} |' for x in data["price_discrepancies"]]
    out += ["", "Сверять непосредственно в магазине. Отсутствующая цена не подменяется предположением.", ""]
(ROOT / "docs/recipes.md").write_text("\n".join(out)+"\n", encoding="utf-8")
