-- 006 重建 clothes 表时将「裤子」迁移为「下装」，但 outfit_items 的历史快照未同步，这里补齐。
-- outfit_items.category 是加入穿搭时保存的衣物分类快照，需与最新枚举保持一致。
UPDATE outfit_items SET category='下装' WHERE category='裤子';
