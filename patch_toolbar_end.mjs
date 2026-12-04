import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const oldStr = `                  </div>
                </div>
                </>
              )}
            </div>
          </div>

          {/* Page Layout & Controls Bar */}`;

const newStr = `                  </div>
                </div>
                </>
              )}
            </div>
          </div>
          )}

          {/* Page Layout & Controls Bar */}`;

code = code.replace(oldStr, newStr);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
