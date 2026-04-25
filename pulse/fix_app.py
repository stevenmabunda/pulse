
import sys

with open('src/App.tsx', 'r') as f:
    content = f.read()

# Replace topic preview map with guard
old_block = 'markets.slice(0, 3).map((m, i) => ('
new_block = '(markets || []).slice(0, 3).map((m, i) => ('
content = content.replace(old_block, new_block)

# Replace unsafe access
content = content.replace('{m.category}', '{m.category || "Pulse"}')
content = content.replace('{m.title}', '{m.title || "Untitled Pulse"}')
content = content.replace('{o.label}', '{o.label || "Option"}')
content = content.replace('{o.sentimentPercentage}%', '{(o.sentimentPercentage || 0)}%')
content = content.replace('animate={{ width: `${o.sentimentPercentage}%` }}', 'animate={{ width: `${(o.sentimentPercentage || 0)}%` }}')

with open('src/App.tsx', 'w') as f:
    f.write(content)
