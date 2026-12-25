-- Bảng màu nhãn đổi sang 9 màu tươi, ba màu trầm cũ chuyển sang màu mới gần nhất.
UPDATE "task_label" SET "color" = CASE "color"
	WHEN 'olive' THEN 'lime'
	WHEN 'brown' THEN 'orange'
	WHEN 'navy' THEN 'indigo'
END
WHERE "color" IN ('olive', 'brown', 'navy');
