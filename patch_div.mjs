import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const oldEnd = `                  {/* Page Footer Badge */}
                  <div className="absolute bottom-2 left-4 text-[10px] text-stone-400 font-mono select-none pointer-events-none">
                    {pIdx + 1} / {activeDoc.pages.length}
                  </div>
                </div>
              );
            })}
          </div>`;

const newEnd = `                  {/* Page Footer Badge */}
                  <div className="absolute bottom-2 left-4 text-[10px] text-stone-400 font-mono select-none pointer-events-none">
                    {pIdx + 1} / {activeDoc.pages.length}
                  </div>
                </div>
                </div>
              );
            })}
          </div>`;

code = code.replace(oldEnd, newEnd);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
