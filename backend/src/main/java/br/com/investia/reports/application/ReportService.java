package br.com.investia.reports.application;

import br.com.investia.accounts.api.dto.AccountDtos.AccountResponse;
import br.com.investia.accounts.application.AccountService;
import br.com.investia.planning.domain.PlannedExpense;
import br.com.investia.planning.infrastructure.jpa.PlannedExpenseJpaRepository;
import br.com.investia.transactions.domain.Transaction;
import br.com.investia.transactions.domain.TransactionType;
import br.com.investia.transactions.infrastructure.jpa.TransactionJpaRepository;
import lombok.RequiredArgsConstructor;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Relatório de gastos do mês em CSV e PDF. */
@Service
@RequiredArgsConstructor
public class ReportService {

    private static final DateTimeFormatter BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final TransactionJpaRepository transactions;
    private final PlannedExpenseJpaRepository planned;
    private final AccountService accounts;

    private record Line(String date, String description, String kind, String category,
                        String account, BigDecimal amount, String status) {
    }

    @Transactional(readOnly = true)
    public byte[] expensesCsv(UUID userId, int year, int month) {
        StringBuilder sb = new StringBuilder("\uFEFF");
        sb.append("Data;Descrição;Origem;Tipo;Categoria;Conta;Situação;Valor\n");
        for (Line l : lines(userId, year, month)) {
            sb.append(csv(l.date())).append(';')
                    .append(csv(l.description())).append(';')
                    .append(csv(l.kind())).append(';')
                    .append(csv(l.category())).append(';')
                    .append(csv(l.account())).append(';')
                    .append(csv(l.status())).append(';')
                    .append(decimal(l.amount())).append('\n');
        }
        sb.append(";;;;;;Total;").append(decimal(total(userId, year, month))).append('\n');
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    @Transactional(readOnly = true)
    public byte[] expensesPdf(UUID userId, int year, int month) {
        List<Line> lines = lines(userId, year, month);
        BigDecimal total = total(userId, year, month);
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDPage page = new PDPage(PDRectangle.A4);
            doc.addPage(page);

            float margin = 48;
            float width = page.getMediaBox().getWidth() - margin * 2;
            float y = page.getMediaBox().getHeight() - margin;

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(bold, 16);
                cs.newLineAtOffset(margin, y);
                cs.showText("InvestIA — Relatório de gastos");
                cs.endText();
                y -= 20;

                cs.beginText();
                cs.setFont(regular, 10);
                cs.newLineAtOffset(margin, y);
                cs.showText("Competência: " + monthLabel(year, month) + "   ·   Lançamentos: " + lines.size());
                cs.endText();
                y -= 24;

                float[] cols = {margin, margin + 62, margin + 250, margin + 330, margin + 400, margin + width - 70};
                cs.setFont(bold, 9);
                cs.beginText();
                cs.newLineAtOffset(cols[0], y);
                cs.showText("Data");
                cs.endText();
                cs.beginText();
                cs.newLineAtOffset(cols[1], y);
                cs.showText("Descrição");
                cs.endText();
                cs.beginText();
                cs.newLineAtOffset(cols[2], y);
                cs.showText("Tipo");
                cs.endText();
                cs.beginText();
                cs.newLineAtOffset(cols[3], y);
                cs.showText("Conta");
                cs.endText();
                cs.beginText();
                cs.newLineAtOffset(cols[5], y);
                cs.showText("Valor");
                cs.endText();
                y -= 6;
                cs.moveTo(margin, y);
                cs.lineTo(margin + width, y);
                cs.stroke();
                y -= 14;

                cs.setFont(regular, 9);
                for (Line l : lines) {
                    if (y < margin + 40) {
                        break;
                    }
                    cs.beginText();
                    cs.newLineAtOffset(cols[0], y);
                    cs.showText(l.date());
                    cs.endText();
                    cs.beginText();
                    cs.newLineAtOffset(cols[1], y);
                    cs.showText(clip(l.description(), 34));
                    cs.endText();
                    cs.beginText();
                    cs.newLineAtOffset(cols[2], y);
                    cs.showText(clip(l.kind(), 14));
                    cs.endText();
                    cs.beginText();
                    cs.newLineAtOffset(cols[3], y);
                    cs.showText(clip(l.account(), 12));
                    cs.endText();
                    cs.beginText();
                    cs.newLineAtOffset(cols[5], y);
                    cs.showText(decimal(l.amount()));
                    cs.endText();
                    y -= 14;
                }

                y -= 6;
                cs.moveTo(margin, y);
                cs.lineTo(margin + width, y);
                cs.stroke();
                y -= 16;
                cs.setFont(bold, 11);
                cs.beginText();
                cs.newLineAtOffset(cols[3], y);
                cs.showText("Total");
                cs.endText();
                cs.beginText();
                cs.newLineAtOffset(cols[5], y);
                cs.showText("R$ " + decimal(total));
                cs.endText();
            }
            doc.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Falha ao gerar o PDF do relatório", e);
        }
    }

    private List<Line> lines(UUID userId, int year, int month) {
        YearMonth ym = YearMonth.of(year, month);
        Map<UUID, String> accountNames = accounts.list(userId).stream()
                .collect(Collectors.toMap(a -> UUID.fromString(a.id()), AccountResponse::name, (a, b) -> a));

        List<Line> result = new ArrayList<>();
        for (Transaction t : transactions.findAllByUserIdAndDateBetweenOrderByDateAsc(
                userId, ym.atDay(1), ym.atEndOfMonth())) {
            if (t.getType() != TransactionType.EXPENSE) {
                continue;
            }
            result.add(new Line(
                    t.getDate().format(BR),
                    t.getDescription(),
                    "Lançamento",
                    "—",
                    accountNames.getOrDefault(t.getAccountId(), "—"),
                    t.getAmount().value(),
                    t.getStatus().name()));
        }
        for (PlannedExpense p : planned.findAllByUserIdAndDueDateBetweenOrderByDueDateAsc(
                userId, ym.atDay(1), ym.atEndOfMonth())) {
            result.add(new Line(
                    p.getDueDate().format(BR),
                    p.getDescription(),
                    "Planejamento",
                    p.getKind().name(),
                    p.getCardAccountId() == null ? "—" : accountNames.getOrDefault(p.getCardAccountId(), "—"),
                    p.getAmount().value(),
                    p.getStatus().name()));
        }
        result.sort((a, b) -> a.date().compareTo(b.date()));
        return result;
    }

    private BigDecimal total(UUID userId, int year, int month) {
        return lines(userId, year, month).stream()
                .map(Line::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static String monthLabel(int year, int month) {
        return LocalDate.of(year, month, 1)
                .format(DateTimeFormatter.ofPattern("MMMM 'de' yyyy", java.util.Locale.forLanguageTag("pt-BR")));
    }

    private static String decimal(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP).toPlainString().replace('.', ',');
    }

    private static String csv(String value) {
        if (value == null) {
            return "";
        }
        String clean = value.replace('\n', ' ').replace('\r', ' ').replace(';', ',');
        // planilhas executam texto que começa assim como fórmula; o apóstrofo o mantém como texto
        return clean.matches("\\s*[=+\\-@\\t].*") ? "'" + clean : clean;
    }

    private static String clip(String value, int max) {
        if (value == null) {
            return "";
        }
        return value.length() <= max ? value : value.substring(0, max - 1) + "…";
    }
}
