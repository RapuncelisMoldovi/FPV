from pathlib import Path
import re
import sys

path = Path(__file__).with_name("B02.04-technical-scenario.md")
text = path.read_text(encoding="utf-8")
errors: list[str] = []

required_sections = [
    "## 1. Назначение урока",
    "## 2. Режимы",
    "## 3. Сцена и объекты",
    "## 4. Начальное состояние",
    "## 5. Управление",
    "## 6. Модель состояний",
    "## 7. Пошаговый сценарий",
    "## 8. Событийная модель",
    "## 9. Расчётная модель",
    "## 10. Оценка результата",
    "## 11. Дефекты и обратная связь",
    "## 12. Визуальная модель соединения",
    "## 13. Подсказки",
    "## 14. Экран результата",
    "## 15. Профиль упражнения",
    "## 16. Технические компоненты реализации",
    "## 17. Тестирование",
    "## 18. Телеметрия разработки и обучения",
    "## 19. Критерии готовности урока",
    "## 20. Материалы, необходимые до производства",
    "## 21. Предлагаемый порядок разработки",
]
for section in required_sections:
    if text.count(section) != 1:
        errors.append(f"Раздел должен встречаться один раз: {section}")

for step in range(13):
    code = f"S{step:02d}."
    count = len(re.findall(rf"\|\s*{re.escape(code)}\s", text))
    if count != 1:
        errors.append(f"Шаг {code[:-1]}: ожидалась 1 строка сценария, найдено {count}")

required_fragments = [
    "INTRO", "SAFETY_CHECK", "WORK_JOINT", "COOLING", "INSPECTION", "COMPLETE",
    "type LessonEvent = {", "ticksPerSecond: 60", "contactQualityEffective =",
    "thermalState(t + dt) =", "wettingAllowed =", "solderVolume +=",
    "overheatExposure +=", "bridgeDetected =", "jointSolid =",
    "0.20 × preparationScore", "0.35 × processScore", "0.35 × jointScore",
    "0.10 × inspectionScore", "### 17.1. Модульные тесты расчёта",
    "### 17.2. Тесты конечного автомата", "### 17.3. Сквозные сценарии Playwright",
    "REQUIRES_CALIBRATION", "REQUIRES_EXPERT_REVIEW", "REQUIRES_UX_TEST",
]
for fragment in required_fragments:
    if fragment not in text:
        errors.append(f"Отсутствует обязательный фрагмент: {fragment}")

defect_codes = re.findall(r"^\| `([A-Z][A-Z0-9-]+)` \|", text, flags=re.MULTILINE)
if len(defect_codes) != 15:
    errors.append(f"Ожидалось 15 кодов дефектов, найдено {len(defect_codes)}")
duplicates = sorted({code for code in defect_codes if defect_codes.count(code) > 1})
if duplicates:
    errors.append("Дублирующиеся коды дефектов: " + ", ".join(duplicates))

if text.count("```") % 2:
    errors.append("Непарное число ограничителей блоков кода")

if errors:
    print("ПРОВЕРКА НЕ ПРОЙДЕНА")
    for error in errors:
        print(f"- {error}")
    sys.exit(1)

print("ПРОВЕРКА ПРОЙДЕНА")
print(f"Файл: {path.name}")
print(f"Строк: {len(text.splitlines())}; байт: {path.stat().st_size}")
print(f"Основных разделов: {len(required_sections)}; шагов: 13; дефектов: {len(defect_codes)}")
print("Дубликатов кодов дефектов и непарных блоков кода не обнаружено.")
print("Плавающие REQUIRES_* сохранены как обязательные места экспертной калибровки.")
