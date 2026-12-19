# Content format — draft 1

One JSON file per lesson, Markdown strings with LaTeX delimiters. UTF-8. Stable IDs independent of display titles. Sources are references, not permission to reproduce copyrighted text. Drafts are never published automatically.

## Editorial sequence
1. Prerequisites and measurable objectives.
2. Definitions and laws before applications; state assumptions and units.
3. Coherent explanation and derivation where appropriate.
4. One worked example with reasoning, then a linked model or experiment.
5. Summary and independent checks linked to skill IDs.

## Proposed layout
- content/lessons/<id>.json
- content/chapters/<id>.json
- content/skills/<id>.json
- content/tasks/<id>.json
- content/sources/<id>.json

Only the lesson schema is implemented in this draft. Other schemas and runtime integration remain pending. Markdown must be rendered safely, with raw HTML disabled. Validate references, unique IDs, prerequisite cycles and review status before publication. Review status is not proof of actual review: retain reviewer and evidence separately.

Pilot: graphs and motion. School textbook source mapping pending. Existing app remains unchanged.


## Cross-topic links / Перекрёстные ссылки
Каждая зависимость между темами должна иметь стабильный идентификатор и обратную ссылку. В текущем уроке даётся достаточное локальное объяснение; ссылка не заменяет теорию. До появления целевого урока связь хранится как planned, без неработающей ссылки в интерфейсе.

Первый обязательный случай: `gm-lesson-coordinates` (раздел `plane-distance`) ↔ планируемый урок `geometry-pythagorean-theorem`. Связь: применение / математическая предпосылка. При публикации геометрического урока проверить обе ссылки. Дополнительные применения: перемещение, навигация, сложение перпендикулярных векторов. Интерактивная демонстрация Пифагора в уроке координат остаётся отдельной незавершённой задачей.


## Editorial quality gate
Не наращивать число уроков за счёт качества. Уроки 2–3 требуют содержательной переработки до продолжения главы. Структура: содержательный проблемный вопрос → гипотеза и исследование → строгая теория и вывод → неочевидные случаи и межпредметные связи → разноуровневая практика. Интерактивность должна помогать открывать закономерности, а не только демонстрировать готовые ответы. Проверять объяснения по школьным учебникам; использовать Хьюитта, Перельмана, Стюарта и Фейнмана как источники концептуального подхода после изучения соответствующих материалов. Не считать подключение урока признаком методической готовности. Согласованный текст урока 1 не переписывать без необходимости.
