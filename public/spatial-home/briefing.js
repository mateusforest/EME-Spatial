/* A4 measurements in millimetres. New pages repeat the studio masthead. */
function downloadBriefing(service, projectName, description) {
  const pdf = new window.jspdf.jsPDF({format: 'a4', compress: true});
  const width = 210;
  const margin = 21;
  const column = width - 2 * margin;
  const bottom = 265;
  let y;

  pdf.setProperties({title: projectName ? 'Briefing · ' + projectName : 'Briefing de projeto', author: 'SPATIAL'});

  function startPage(first = false) {
    if (!first) pdf.addPage();
    pdf.setFillColor(8, 45, 37);
    pdf.rect(0, 0, width, 30, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.setTextColor(248, 249, 240);
    pdf.text('S P A T I A L', margin, 18);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text('Estúdio de arquitetura e criação digital', width - margin, 17, {align: 'right'});
    y = 47;
  }

  function paragraph(text, size = 12, leading = 6.4) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(size);
    const lines = pdf.splitTextToSize(text.replace(/\r\n?/g, '\n').replace(/\t/g, '    '), column);
    for (const line of lines) {
      if (y > bottom) startPage();
      pdf.setFontSize(size);
      pdf.setTextColor(26, 50, 41);
      pdf.text(line, margin, y);
      y += leading;
    }
  }

  function label(text) {
    if (y + 13 > bottom) startPage();
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(53, 98, 80);
    pdf.text(text, margin, y);
    y += 8;
  }

  startPage(true);
  label(new Intl.DateTimeFormat('pt-BR', {dateStyle:'long'}).format(new Date()));
  y += 4;
  paragraph('Briefing de projeto', 29, 15);
  if (projectName) { label('PROJETO'); paragraph(projectName); y += 7; }
  label('SOLUÇÃO SELECIONADA');
  paragraph(service, 15, 9);
  y += 6;
  label('DESCRIÇÃO DO PROJETO');
  paragraph(description);

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setDrawColor(180, 197, 185);
    pdf.line(margin, 276, width - margin, 276);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(66, 90, 76);
    pdf.setFontSize(9);
    pdf.text('SPATIAL  /  Briefing', margin, 283);
    pdf.text(page + ' / ' + pages, width - margin, 283, {align:'right'});
  }
  pdf.save('briefing-spatial.pdf');
}
