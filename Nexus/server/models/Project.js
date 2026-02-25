const mongoose = require('mongoose');

const ProjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Project name is required'],
    trim: true,
  },
  isPrivate: {
    type: Boolean,
    default: true,
  },
  canvases: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Canvas',
    },
  ],
}, { timestamps: true });

module.exports = mongoose.model('Project', ProjectSchema);
