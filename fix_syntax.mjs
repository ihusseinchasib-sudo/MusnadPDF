import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const badSyntax = `                </>
              )}
            </div>
          </div>
          )}`;

const goodSyntax = `                </>
              )}
            </div>
            </div>
          </div>
          )}`;

code = code.replace(badSyntax, goodSyntax);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
