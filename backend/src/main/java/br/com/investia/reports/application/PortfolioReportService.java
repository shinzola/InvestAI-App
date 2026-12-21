package br.com.investia.reports.application;

import br.com.investia.portfolio.api.dto.PortfolioDtos.PositionResponse;
import br.com.investia.portfolio.application.PortfolioService;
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
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PortfolioReportService {
    private final PortfolioService portfolio;

    @Transactional(readOnly = true)
    public byte[] positionsPdf(UUID userId, String type) {
        List<PositionResponse> rows = portfolio.listPositions(userId).stream()
                .filter(p -> type.equals("ALL") || p.type().equals(type))
                .filter(p -> p.quantity().signum() > 0)
                .toList();
        BigDecimal total = rows.stream().map(PositionResponse::marketValue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        String title = switch (type) {
            case "ACAO" -> "Relatorio da carteira - Acoes";
            case "FII" -> "Relatorio da carteira - Fundos e Fiagros";
            default -> "Relatorio da carteira - Acoes e Fundos";
        };

        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDRectangle pageSize = PDRectangle.A4;
            float margin = 36;
            float[] columns = {margin, 95, 285, 345, 405, 475};
            float bottom = 45;
            PDPageContentStream stream = null;
            float y = 0;

            for (int i = 0; i < Math.max(rows.size(), 1); i++) {
                if (stream == null || y < bottom + 40) {
                    if (stream != null) stream.close();
                    PDPage page = new PDPage(pageSize);
                    doc.addPage(page);
                    stream = new PDPageContentStream(doc, page);
                    y = pageSize.getHeight() - margin;
                    text(stream, bold, 15, margin, y, title);
                    y -= 18;
                    text(stream, regular, 9, margin, y, "Gerado em " + LocalDate.now() + " | Posicoes atuais: " + rows.size());
                    y -= 24;
                    text(stream, bold, 8, columns[0], y, "Ticker");
                    text(stream, bold, 8, columns[1], y, "Ativo");
                    text(stream, bold, 8, columns[2], y, "Quantidade");
                    text(stream, bold, 8, columns[3], y, "Preco medio");
                    text(stream, bold, 8, columns[4], y, "Cotacao");
                    text(stream, bold, 8, columns[5], y, "Valor atual");
                    y -= 8;
                    stream.moveTo(margin, y);
                    stream.lineTo(pageSize.getWidth() - margin, y);
                    stream.stroke();
                    y -= 15;
                }
                if (rows.isEmpty()) {
                    text(stream, regular, 9, margin, y, "Nenhuma posicao adquirida para este filtro.");
                    y -= 15;
                } else {
                    PositionResponse row = rows.get(i);
                    text(stream, regular, 8, columns[0], y, row.ticker());
                    text(stream, regular, 8, columns[1], y, clip(row.name(), 32));
                    text(stream, regular, 8, columns[2], y, row.quantity().stripTrailingZeros().toPlainString());
                    text(stream, regular, 8, columns[3], y, money(row.averagePrice()));
                    text(stream, regular, 8, columns[4], y, money(row.currentPrice()));
                    text(stream, regular, 8, columns[5], y, money(row.marketValue()));
                    y -= 15;
                }
            }
            y -= 3;
            stream.moveTo(margin, y);
            stream.lineTo(pageSize.getWidth() - margin, y);
            stream.stroke();
            y -= 17;
            text(stream, bold, 10, columns[4], y, "Total");
            text(stream, bold, 10, columns[5], y, money(total));
            stream.close();
            doc.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Falha ao gerar PDF da carteira", e);
        }
    }

    private static void text(PDPageContentStream stream, PDType1Font font, float size,
                             float x, float y, String value) throws IOException {
        stream.beginText();
        stream.setFont(font, size);
        stream.newLineAtOffset(x, y);
        stream.showText(value);
        stream.endText();
    }

    private static String clip(String value, int max) {
        if (value == null) return "";
        String safe = value.replaceAll("[^\\x20-\\x7E]", "?");
        return safe.length() <= max ? safe : safe.substring(0, max - 3) + "...";
    }

    private static String money(BigDecimal value) {
        DecimalFormatSymbols symbols = DecimalFormatSymbols.getInstance(Locale.forLanguageTag("pt-BR"));
        return "R$ " + new DecimalFormat("#,##0.00", symbols).format(value);
    }
}
