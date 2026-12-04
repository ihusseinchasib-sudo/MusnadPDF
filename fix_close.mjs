import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const target = `                    </label>
                  </div>
                </div>
              )}`;

const replacement = `                    </label>
                  </div>
                </div>
                </>
              )}`;

code = code.replace(target, replacement);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
