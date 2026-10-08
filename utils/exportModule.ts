import pptxgen from "pptxgenjs";
import { InteractiveModule } from '../types';
import { loadHtml2Pdf } from '../services/geminiService';

export const exportModuleToPPTX = async (module: InteractiveModule) => {
  const pptx = new pptxgen();
  pptx.author = 'LessonPlanner AI';
  pptx.company = 'LessonPlanner AI';
  pptx.title = module.topic;

  module.pages?.forEach(page => {
    const slide = pptx.addSlide();
    if (page.type === 'slide') {
      slide.addText(page.title || 'Slide', { x: 0.5, y: 0.5, fontSize: 24, bold: true, color: '363636' });
      if (page.imageUrl) {
        slide.addImage({ path: page.imageUrl, x: 0.5, y: 1.5, w: 4, h: 3 });
      }
      page.content?.forEach((point, i) => {
        slide.addText(`• ${point}`, { x: 0.5, y: (page.imageUrl ? 5.0 : 1.5) + (i * 0.4), fontSize: 18, color: '363636' });
      });
    } else if (page.type === 'flashcard') {
      slide.addText('Flashcard Review', { x: 0.5, y: 0.5, fontSize: 18, color: '6366f1', bold: true });
      slide.addText(`Q: ${page.front}`, { x: 0.5, y: 1.5, fontSize: 24, bold: true, color: '363636' });
      slide.addText(`A: ${page.back}`, { x: 0.5, y: 3.0, fontSize: 20, color: '363636' });
    } else if (page.type === 'mini_question') {
      slide.addText('Knowledge Check', { x: 0.5, y: 0.5, fontSize: 18, color: '10b981', bold: true });
      slide.addText(page.question || '', { x: 0.5, y: 1.2, fontSize: 22, bold: true, color: '363636' });
      page.options?.forEach((opt, i) => {
        const isCorrect = opt === page.correctAnswer;
        slide.addText(`${isCorrect ? '[✓]' : '[ ]'} ${opt}`, { x: 0.5, y: 2.5 + (i * 0.5), fontSize: 18, color: isCorrect ? '10b981' : '363636' });
      });
    }
  });

  await pptx.writeFile({ fileName: `${module.topic.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_module.pptx` });
};

export const exportModuleToPDF = async (module: InteractiveModule) => {
  const html2pdfLib = await loadHtml2Pdf();
  const element = document.createElement('div');
  element.style.padding = '40px';
  element.style.fontFamily = 'sans-serif';
  
  let html = `<h1>${module.topic}</h1><hr/>`;
  
  module.pages?.forEach(page => {
    html += `<div style="page-break-after: always; padding-top: 20px;">`;
    if (page.type === 'slide') {
      html += `<h2>${page.title}</h2>`;
      if (page.imageUrl) html += `<img src="${page.imageUrl}" style="max-height: 300px; max-width: 100%; border-radius: 8px; margin-bottom: 20px;" />`;
      html += `<ul>${page.content?.map(c => `<li style="font-size: 18px; margin-bottom: 10px;">${c}</li>`).join('') || ''}</ul>`;
    } else if (page.type === 'flashcard') {
      html += `<h3 style="color: #6366f1">Flashcard</h3>`;
      html += `<h2>Q: ${page.front}</h2>`;
      html += `<h2>A: ${page.back}</h2>`;
    } else if (page.type === 'mini_question') {
      html += `<h3 style="color: #10b981">Knowledge Check</h3>`;
      html += `<h2>${page.question}</h2>`;
      html += `<ul>${page.options?.map(opt => `<li style="font-size: 18px; margin-bottom: 10px; color: ${opt === page.correctAnswer ? '#10b981' : '#333'}">${opt === page.correctAnswer ? '✓' : '○'} ${opt}</li>`).join('') || ''}</ul>`;
    }
    html += `</div>`;
  });
  
  element.innerHTML = html;
  
  const opt = {
    margin:       0.5,
    filename:     `${module.topic.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_module.pdf`,
    image:        { type: 'jpeg', quality: 0.98 },
    html2canvas:  { scale: 2 },
    jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
  };
  
  await html2pdfLib().set(opt).from(element).save();
};
